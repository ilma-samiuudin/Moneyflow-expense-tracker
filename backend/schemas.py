from pydantic import BaseModel, ConfigDict, EmailStr, field_validator
from datetime import datetime
import math
from typing import List, Optional

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2 or len(cleaned) > 80:
            raise ValueError("Name must be between 2 and 80 characters")
        return cleaned

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("Password must be at least 8 characters")
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be 72 bytes or fewer")
        if value.strip() != value:
            raise ValueError("Password cannot start or end with a space")
        return value

class UserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    created_at: datetime

    model_config = ConfigDict(from_attributes = True)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None

class PasswordChange(BaseModel):
    current_password: str
    new_password: str

    @field_validator("current_password")
    @classmethod
    def validate_current_password(cls, value: str) -> str:
        if not value:
            raise ValueError("Current password is required")
        return value

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("New password must be at least 8 characters")
        if len(value.encode("utf-8")) > 72:
            raise ValueError("New password must be 72 bytes or fewer")
        if value.strip() != value:
            raise ValueError("New password cannot start or end with a space")
        return value

class Token(BaseModel):
    access_token: str
    token_type: str

class CategoryCreate(BaseModel):
    name: str
    type: str

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None

class CategoryResponse(BaseModel):
    id: int
    name: str
    type: str
    user_id: int

    model_config = ConfigDict(from_attributes = True)

# Alias: categories router uses schemas.Category for the response model
Category = CategoryResponse

class AccountCreate(BaseModel):
    name: str
    type: str = "cash"
    opening_balance: float = 0.0

class AccountUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    opening_balance: Optional[float] = None
    is_active: Optional[bool] = None

class AccountResponse(BaseModel):
    id: int
    name: str
    type: str
    opening_balance: float
    is_active: bool
    balance: float

class TransferCreate(BaseModel):
    to_account_id: int
    amount: float
    description: Optional[str] = None
    date: Optional[datetime] = None

    @field_validator("amount", mode="before")
    @classmethod
    def parse_amount(cls, value):
        return float(str(value).replace(",", ""))

class TransactionCreate(BaseModel):
    amount: float
    type: str
    description: Optional[str] = None
    date: Optional[datetime] = None
    category_id: Optional[int] = None
    account_id: int

    @field_validator("amount", mode="before")
    @classmethod
    def parse_amount(cls, value):
        return float(str(value).replace(",", ""))

class TransactionUpdate(BaseModel):
    amount: Optional[float] = None
    type: Optional[str] = None
    description: Optional[str] = None
    date: Optional[datetime] = None
    category_id: Optional[int] = None
    account_id: Optional[int] = None

    @field_validator("amount", mode="before")
    @classmethod
    def parse_amount(cls, value):
        return None if value is None else float(str(value).replace(",", ""))

class TransactionResponse(BaseModel):
    id: int
    amount: float
    type: str
    description: Optional[str] = None
    date: datetime
    user_id: int
    category_id: Optional[int] = None
    account_id: Optional[int] = None
    goal_id: Optional[int] = None

    model_config = ConfigDict(from_attributes = True)


class SummaryResponse(BaseModel):
    total_income: float
    total_expense: float
    balance: float


class CategoryBreakdown(BaseModel):
    category_name: str
    total_amount: float


class CreateBudget(BaseModel):
    monthly_limit: float
    month: str
    category_id: Optional[int] = None

class BudgetStatusResponse(BaseModel):
    month: str
    monthly_limit: float
    total_spent: float
    remaining_budget: float
    alert_message: str
    category_id: Optional[int] = None


class GoalCreate(BaseModel):
    name: str
    target_amount: float
    deadline: Optional[datetime] = None
    model_config = ConfigDict(extra="forbid")

class GoalUpdate(BaseModel):
    name: Optional[str] = None
    target_amount: Optional[float] = None
    deadline: Optional[datetime] = None
    model_config = ConfigDict(extra="forbid")

class GoalResponse(BaseModel):
    id: int
    name: str
    target_amount: float
    saved_amount: float
    deadline: Optional[datetime] = None
    progress_percent: float


class GoalContributionCreate(BaseModel):
    amount: float
    account_id: int

    @field_validator("amount", mode="before")
    @classmethod
    def parse_amount(cls, value):
        return float(str(value).replace(",", ""))

    @field_validator("amount")
    @classmethod
    def validate_amount(cls, value: float) -> float:
        if not math.isfinite(value) or value <= 0:
            raise ValueError("Amount must be greater than 0")
        return value


class GoalContributionResponse(BaseModel):
    id: int
    amount: float
    date: datetime
    account_name: str


class RecurringCreate(BaseModel):
    amount: float
    type: str
    kind: Optional[str] = None
    description: Optional[str] = None
    category_id: int
    account_id: int
    frequency: str = "monthly"
    start_date: Optional[datetime] = None

class RecurringUpdate(BaseModel):
    amount: Optional[float] = None
    type: Optional[str] = None
    kind: Optional[str] = None
    description: Optional[str] = None
    category_id: Optional[int] = None
    account_id: Optional[int] = None
    frequency: Optional[str] = None
    next_run_date: Optional[datetime] = None
    is_active: Optional[bool] = None

class RecurringResponse(BaseModel):
    id: int
    amount: float
    type: str
    kind: str = "expense"
    payment_status: str
    description: Optional[str] = None
    frequency: str
    next_run_date: datetime
    is_active: bool
    category_id: int
    account_id: Optional[int] = None
    user_id: int

    model_config = ConfigDict(from_attributes = True)


class NotificationResponse(BaseModel):
    id: int
    code: Optional[str] = None
    title: str
    message: str
    type: str
    month: Optional[str] = None
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes = True)


class UserSettingsUpdate(BaseModel):
    theme: str

class UserSettingsResponse(BaseModel):
    theme: str

    model_config = ConfigDict(from_attributes = True)


class ReportResponse(BaseModel):
    start_date: str
    end_date: str
    total_income: float
    total_expense: float
    balance: float
    transaction_count: int
    breakdown: List[CategoryBreakdown]


class InsightOverview(BaseModel):
    month: str
    total_income: float
    total_expense: float
    balance: float
    savings_rate: float
    transaction_count: int
    average_daily_spend: float
    biggest_expense_amount: float
    biggest_expense_label: Optional[str] = None
    expense_change_percent: float
    projected_expense: float
    days_elapsed: int
    days_in_month: int

class TrendPoint(BaseModel):
    month: str
    total_income: float
    total_expense: float
    balance: float

class TopCategory(BaseModel):
    category_name: str
    total_amount: float
    share_percent: float

class DailyPoint(BaseModel):
    day: int
    total_amount: float

class ForecastResponse(BaseModel):
    month: str
    spent_so_far: float
    average_daily_spend: float
    projected_expense: float
    remaining_days: int
    budget_limit: Optional[float] = None
    projected_over_budget: bool

class SafeToSpendResponse(BaseModel):
    available_balance: float
    upcoming_bills: float
    planned_savings: float
    safe_to_spend: float
    bills_count: int
    goals_count: int
    period_days: int


class DashboardResponse(BaseModel):
    overview: InsightOverview
    recent_transactions: List[TransactionResponse]
    budget: Optional[BudgetStatusResponse] = None
    goals: List[GoalResponse]
    unread_notifications: int
    safe_to_spend: SafeToSpendResponse
