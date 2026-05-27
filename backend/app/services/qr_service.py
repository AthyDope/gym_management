import qrcode
from io import BytesIO

def generate_member_qr(member_id: str) -> BytesIO:
    """
    Generates a QR code image for a given member ID.
    Returns a BytesIO buffer containing the PNG image.
    """
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_L,
        box_size=10,
        border=4,
    )
    # Encode the member_id directly in the QR code
    qr.add_data(member_id)
    qr.make(fit=True)
    
    # Create an image from the QR code instance
    img = qr.make_image(fill_color="black", back_color="white")
    
    # Save the image to an in-memory bytes buffer
    buffer = BytesIO()
    img.save(buffer, format="PNG")
    buffer.seek(0)
    
    return buffer
