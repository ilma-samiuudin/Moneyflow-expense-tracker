import calendar
from datetime import datetime, time, timedelta


def is_valid_month(month):
    if not month or len(month) != 7 or month[4] != "-":
        return False

    if not (month[0:4].isdigit() and month[5:7].isdigit()):
        return False

    return 1 <= int(month[5:7]) <= 12


def month_bounds(month):
    """month = 'YYYY-MM' -> (start, end_exclusive)"""
    year = int(month[0:4])
    mon = int(month[5:7])

    start = datetime(year, mon, 1)
    if mon == 12:
        end = datetime(year + 1, 1, 1)
    else:
        end = datetime(year, mon + 1, 1)

    return start, end


def date_range(start_date, end_date):
    """date objects -> (start datetime, end_exclusive datetime)"""
    start = datetime.combine(start_date, time.min) if start_date else None
    end = datetime.combine(end_date + timedelta(days=1), time.min) if end_date else None
    return start, end


def month_of(value):
    return f"{value.year}-{value.month:02d}"


def current_month():
    return month_of(datetime.now())


def shift_month(month, delta):
    """For example, shift '2026-11' by -1 month to get '2026-10'."""
    year = int(month[0:4])
    mon = int(month[5:7])

    total = year * 12 + (mon - 1) + delta

    return f"{total // 12}-{total % 12 + 1:02d}"


def days_in_month(month):
    year = int(month[0:4])
    mon = int(month[5:7])

    return calendar.monthrange(year, mon)[1]


def add_month(value):
    year = value.year + (value.month // 12)
    month = value.month % 12 + 1
    day = min(value.day, calendar.monthrange(year, month)[1])
    return value.replace(year=year, month=month, day=day)


def next_occurrence(value, frequency):
    frequency = (frequency or "monthly").lower()

    if frequency == "daily":
        return value + timedelta(days=1)
    if frequency == "weekly":
        return value + timedelta(weeks=1)
    if frequency == "yearly":
        return value.replace(year=value.year + 1)

    return add_month(value)
