import csv
import io
from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import func
from sqlalchemy.orm import Session
import models, schemas
from utils.jwt import get_current_user, get_db
from utils.dates import date_range
from utils.money import money_float, sum_money

router = APIRouter(prefix="/reports", tags=["Reports"])


def apply_filters(query, start_date, end_date, tx_type, category_id, search=None):
    start, end = date_range(start_date, end_date)

    if start:
        query = query.filter(models.Transaction.date >= start)
    if end:
        query = query.filter(models.Transaction.date < end)
    if tx_type:
        query = query.filter(models.Transaction.type == tx_type)
    if category_id:
        query = query.filter(models.Transaction.category_id == category_id)
    if search:
        query = query.filter(models.Transaction.description.ilike(f"%{search}%"))

    return query


def fetch_transactions(db: Session, user_id, start_date, end_date, tx_type, category_id, search=None):
    query = db.query(models.Transaction).filter(models.Transaction.user_id == user_id)
    query = apply_filters(query, start_date, end_date, tx_type, category_id, search)

    return query.order_by(models.Transaction.date.asc()).all()


def fetch_breakdown(db: Session, user_id, start_date, end_date, category_id):
    start, end = date_range(start_date, end_date)

    query = db.query(
        models.Category.name,
        func.sum(models.Transaction.amount)
    ).join(
        models.Transaction, models.Transaction.category_id == models.Category.id
    ).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "expense"
    )

    if start:
        query = query.filter(models.Transaction.date >= start)
    if end:
        query = query.filter(models.Transaction.date < end)
    if category_id:
        query = query.filter(models.Transaction.category_id == category_id)

    return query.group_by(models.Category.name).order_by(func.sum(models.Transaction.amount).desc()).all()


def build_totals(transactions):
    total_income = sum_money(t.amount for t in transactions if str(t.type) == "income")
    total_expense = sum_money(t.amount for t in transactions if str(t.type) == "expense")

    return float(total_income), float(total_expense), float(sum_money([total_income, -total_expense]))


def build_pdf(transactions, categories, total_income, total_expense, balance, period):
    from fpdf import FPDF

    pdf = FPDF()
    pdf.add_page()

    pdf.set_font("Helvetica", "B", 16)
    pdf.cell(0, 10, "MoneyFlow - Personal Finance Report", new_x="LMARGIN", new_y="NEXT")

    pdf.set_font("Helvetica", "", 10)
    pdf.cell(0, 6, f"Date range: {period}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 6, f"Income: Rs {total_income:,.2f}   Expense: Rs {total_expense:,.2f}   Balance: Rs {balance:,.2f}", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(4)

    headers = ["Date", "Type", "Category", "Amount (PKR)", "Description"]
    widths = [24, 22, 38, 26, 70]

    pdf.set_font("Helvetica", "B", 9)
    for width, header in zip(widths, headers):
        pdf.cell(width, 8, header, border=1)
    pdf.ln()

    pdf.set_font("Helvetica", "", 9)

    if not transactions:
        pdf.cell(0, 8, "No transactions in this period.", new_x="LMARGIN", new_y="NEXT")

    for tx in transactions:
        tx_type = str(tx.type)
        if tx_type == "transfer_in":
            type_label = "Transfer In"
        elif tx_type == "transfer_out":
            type_label = "Transfer Out"
        else:
            type_label = tx_type.title()

        category = (
            "Transfer"
            if tx_type in {"transfer_in", "transfer_out"}
            else categories.get(tx.category_id, "Uncategorized")
        )
        values = [
            tx.date.strftime("%Y-%m-%d"),
            type_label,
            category,
            f"Rs {float(str(tx.amount)):,.2f}",
            str(tx.description or "")
        ]

        for width, value in zip(widths, values):
            pdf.cell(width, 7, value[:34], border=1)
        pdf.ln()

    return bytes(pdf.output())


@router.get("/", response_model=schemas.ReportResponse)
def get_report(
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    type: Optional[str] = Query(None),
    category_id: Optional[int] = Query(None),
    q: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    transactions = fetch_transactions(db, current_user.id, start_date, end_date, type, category_id, q)
    total_income, total_expense, balance = build_totals(transactions)

    breakdown = [
        {"category_name": name, "total_amount": money_float(total)}
        for name, total in fetch_breakdown(db, current_user.id, start_date, end_date, category_id)
    ]

    return {
        "start_date": str(start_date or ""),
        "end_date": str(end_date or ""),
        "total_income": total_income,
        "total_expense": total_expense,
        "balance": balance,
        "transaction_count": len(transactions),
        "breakdown": breakdown
    }


@router.get("/export")
def export_report(
    format: str = Query("csv"),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    type: Optional[str] = Query(None),
    category_id: Optional[int] = Query(None),
    q: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    export_format = format.lower()

    if export_format not in ["csv", "pdf"]:
        raise HTTPException(status_code=400, detail="Format csv ya pdf hona chahiye")

    transactions = fetch_transactions(db, current_user.id, start_date, end_date, type, category_id, q)
    total_income, total_expense, balance = build_totals(transactions)

    categories = {
        category.id: category.name
        for category in db.query(models.Category).filter(
            models.Category.user_id == current_user.id
        ).all()
    }

    period = f"From {start_date or 'the beginning'} to {end_date or 'today'}"
    filename = f"transactions_{start_date or 'all'}_{end_date or 'all'}"

    if export_format == "csv":
        buffer = io.StringIO()
        writer = csv.writer(buffer)

        writer.writerow(["Date", "Type", "Category", "Amount", "Description"])
        safe = lambda value: "'" + str(value) if str(value).startswith(("=", "+", "-", "@")) else value

        for tx in transactions:
            writer.writerow([
                safe(tx.date.strftime("%Y-%m-%d")),
                safe(tx.type),
                safe(categories[tx.category_id]) if tx.category_id is not None else "",
                f"Rs {float(str(tx.amount)):,.2f}",
                safe(tx.description or "")
            ])

        writer.writerow([])
        writer.writerow(["", "", "Total Income (PKR)", f"Rs {total_income:,.2f}", ""])
        writer.writerow(["", "", "Total Expense (PKR)", f"Rs {total_expense:,.2f}", ""])
        writer.writerow(["", "", "Balance (PKR)", f"Rs {balance:,.2f}", ""])

        return Response(
            content=buffer.getvalue().encode("utf-8"),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{filename}.csv"'}
        )

    content = build_pdf(transactions, categories, total_income, total_expense, balance, period)

    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}.pdf"'}
    )
