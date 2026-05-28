import pandas as pd
from io import BytesIO
from typing import List
from app.finance.utils.currency import format_currency

def create_excel_buffer(df: pd.DataFrame, sheet_name: str, column_mapping: dict = None, columns_to_keep: list = None) -> BytesIO:
    """
    Generic function to convert a DataFrame to an Excel buffer.
    """
    if column_mapping and not df.empty:
        df.rename(columns=column_mapping, inplace=True, errors='ignore')
    
    if columns_to_keep and not df.empty:
        available_cols = [col for col in columns_to_keep if col in df.columns]
        df = df[available_cols]

    buffer = BytesIO()
    with pd.ExcelWriter(buffer, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name=sheet_name)
    buffer.seek(0)
    return buffer

def export_members_to_excel(members_data: List[dict]) -> BytesIO:
    df = pd.DataFrame(members_data)
    mapping = {
        'member_id': 'Member ID',
        'full_name': 'Full Name',
        'phone_number': 'Phone',
        'email': 'Email',
        'joining_date': 'Joined',
        'expiry_date': 'Expires',
        'membership_plan': 'Plan',
        'membership_status': 'Status'
    }
    cols = ['Member ID', 'Full Name', 'Phone', 'Email', 'Plan', 'Status', 'Joined', 'Expires']
    return create_excel_buffer(df, 'Members', mapping, cols)

def export_payments_to_excel(payments_data: List[dict]) -> BytesIO:
    df = pd.DataFrame(payments_data)
    if not df.empty and 'amount' in df.columns:
        df['amount'] = df['amount'].apply(format_currency)
    mapping = {
        'invoice_number': 'Invoice #',
        'member_name': 'Member Name',
        'member_code': 'Member ID',
        'amount': 'Amount (INR)',
        'payment_method': 'Method',
        'payment_status': 'Status',
        'payment_date': 'Date',
        'package_name': 'Package'
    }
    cols = ['Invoice #', 'Member Name', 'Member ID', 'Package', 'Amount (INR)', 'Method', 'Status', 'Date']
    return create_excel_buffer(df, 'Payments', mapping, cols)

def export_attendance_to_excel(attendance_data: List[dict]) -> BytesIO:
    df = pd.DataFrame(attendance_data)
    mapping = {
        'member_name': 'Member Name',
        'member_code': 'Member ID',
        'attendance_date': 'Date',
        'check_in_time': 'Time',
        'attendance_status': 'Status',
        'scan_method': 'Method'
    }
    cols = ['Member Name', 'Member ID', 'Date', 'Time', 'Status', 'Method']
    return create_excel_buffer(df, 'Attendance', mapping, cols)

def export_revenue_report_to_excel(revenue_data: List[dict]) -> BytesIO:
    df = pd.DataFrame(revenue_data)
    if not df.empty and 'total_revenue' in df.columns:
        df['total_revenue'] = df['total_revenue'].apply(format_currency)
    mapping = {
        'month': 'Month',
        'total_revenue': 'Total Revenue (INR)',
        'payment_count': 'Payments Received'
    }
    cols = ['Month', 'Total Revenue (INR)', 'Payments Received']
    return create_excel_buffer(df, 'Revenue Report', mapping, cols)
