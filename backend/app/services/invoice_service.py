import os
from io import BytesIO
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, Image
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from app.models.models import Payment, Member
from app.services.qr_service import generate_member_qr
from app.finance.utils.currency import format_currency, format_indian_date


def _invoice_font() -> str:
    for font_path in [
        r"C:\Windows\Fonts\arial.ttf",
        r"C:\Windows\Fonts\segoeui.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]:
        if os.path.exists(font_path):
            try:
                pdfmetrics.registerFont(TTFont("InvoiceUnicode", font_path))
                return "InvoiceUnicode"
            except Exception:
                continue
    return "Helvetica"


def generate_invoice_pdf(payment: Payment, member: Member, branding: dict | None = None) -> BytesIO:
    branding = branding or {}
    gym_name = branding.get("gym_name") or "GymFlow Premium"
    logo = branding.get("logo")
    primary_color = branding.get("primary_color") or "#4F46E5"
    invoice_footer = branding.get("invoice_footer") or "Please retain this invoice for your records."
    currency = branding.get("currency") or getattr(payment, "currency", "INR") or "INR"
    font_name = _invoice_font()
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40)
    elements = []
    
    styles = getSampleStyleSheet()
    
    # Custom Styles
    title_style = ParagraphStyle(
        'PremiumTitle', 
        parent=styles['Heading1'], 
        fontName=font_name,
        fontSize=24, 
        textColor=colors.HexColor(primary_color),
        spaceAfter=12
    )
    subtitle_style = ParagraphStyle(
        'PremiumSubtitle', 
        parent=styles['Normal'], 
        fontName=font_name,
        fontSize=10, 
        textColor=colors.HexColor('#6b7280')
    )
    header_style = ParagraphStyle(
        'HeaderStyle', 
        parent=styles['Heading2'], 
        fontName=font_name,
        fontSize=14, 
        textColor=colors.HexColor('#374151'),
        spaceBefore=16,
        spaceAfter=8
    )
    normal_style = ParagraphStyle("InvoiceNormal", parent=styles["Normal"], fontName=font_name)
    
    # Top Section: Header & Gym Info
    if logo and os.path.exists(logo.lstrip("/")):
        elements.append(Image(logo.lstrip("/"), width=1.0 * inch, height=1.0 * inch))
        elements.append(Spacer(1, 8))
    elements.append(Paragraph(f"<b>{gym_name}</b>", title_style))
    elements.append(Paragraph("Member billing invoice", subtitle_style))
    elements.append(Spacer(1, 24))
    
    # Invoice Details & Member Info in a 2-column table
    invoice_number = payment.invoice_number or f"INV-{payment.id}"
    
    left_col = [
        Paragraph("<b>Billed To:</b>", header_style),
        Paragraph(f"{member.full_name}", normal_style),
        Paragraph(f"Member ID: {member.member_id}", normal_style),
        Paragraph(f"Email: {member.email or 'N/A'}", normal_style),
        Paragraph(f"Phone: {member.phone_number}", normal_style)
    ]
    
    right_col = [
        Paragraph("<b>Invoice Details:</b>", header_style),
        Paragraph(f"<b>Invoice #:</b> {invoice_number}", normal_style),
        Paragraph(f"<b>Date:</b> {format_indian_date(payment.payment_date)}", normal_style),
        Paragraph(f"<b>Due Date:</b> {format_indian_date(payment.due_date or payment.payment_date)}", normal_style),
        Paragraph(f"<b>Status:</b> {payment.payment_status}", normal_style)
    ]
    
    info_table = Table([[left_col, right_col]], colWidths=[3.5 * inch, 3.5 * inch])
    info_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
    ]))
    elements.append(info_table)
    elements.append(Spacer(1, 30))
    
    # Line Items Table
    data = [
        ['Description', 'Payment Method', 'Amount']
    ]
    
    desc = payment.package_name or 'Membership Fee'
    if payment.notes:
        desc += f" - {payment.notes}"
        
    data.append([
        desc, 
        payment.payment_method or 'Cash', 
        format_currency(payment.amount, currency)
    ])
    
    # Add Total Row
    data.append(['', 'Total Paid:', format_currency(payment.amount, currency)])
    
    t = Table(data, colWidths=[4 * inch, 1.5 * inch, 1.5 * inch])
    t.setStyle(TableStyle([
        # Header Row
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor(primary_color)),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), font_name),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 10),
        ('TOPPADDING', (0, 0), (-1, 0), 10),
        
        # Data Rows
        ('TEXTCOLOR', (0, 1), (-1, -1), colors.HexColor('#1f2937')),
        ('FONTNAME', (0, 1), (-1, -1), font_name),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 8),
        ('TOPPADDING', (0, 1), (-1, -1), 8),
        
        # Grid lines
        ('LINEBELOW', (0, 0), (-1, -1), 1, colors.HexColor('#e5e7eb')),
        
        # Alignment
        ('ALIGN', (1, 0), (-1, -1), 'RIGHT'),
        
        # Total Row styling
        ('FONTNAME', (1, -1), (-1, -1), font_name),
        ('LINEABOVE', (1, -1), (-1, -1), 2, colors.HexColor('#d1d5db')),
    ]))
    elements.append(t)
    elements.append(Spacer(1, 40))
    
    # Bottom Section: QR Code and Terms
    # Get QR Code Buffer
    qr_buffer = generate_member_qr(member.member_id)
    # Since we can't easily position an absolute image without Canvas manipulation,
    # we'll place it in a table at the bottom alongside terms.
    
    # Write QR buffer to a temporary file because Image() prefers a path or a seekable file-like object
    # BytesIO works fine in recent ReportLab versions if seeked to 0
    qr_buffer.seek(0)
    qr_img = Image(qr_buffer, width=1.2*inch, height=1.2*inch)
    
    terms = [
        Paragraph("<b>Terms & Conditions</b>", subtitle_style),
        Paragraph("1. All payments are non-refundable.", subtitle_style),
        Paragraph("2. Membership privileges are non-transferable.", subtitle_style),
        Paragraph(f"3. {invoice_footer}", subtitle_style)
    ]
    
    signature = [
        Spacer(1, 20),
        Paragraph("_______________________", normal_style),
        Paragraph("Authorized Signature", subtitle_style)
    ]
    
    bottom_table = Table([[qr_img, terms, signature]], colWidths=[1.5*inch, 3*inch, 2.5*inch])
    bottom_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('ALIGN', (2, 0), (2, 0), 'RIGHT'),
    ]))
    
    elements.append(bottom_table)
    
    # Build Document
    doc.build(elements)
    buffer.seek(0)
    return buffer
