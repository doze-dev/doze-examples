"""The plain-text receipt the customer's order page and the accountants read."""

from datetime import datetime


def receipt_key(order_id: str) -> str:
    return f"receipts/{order_id}.txt"


def pounds(pence: int) -> str:
    return f"£{pence // 100}.{pence % 100:02d}"


def render(order: dict) -> str:
    placed = datetime.fromisoformat(order["created_at"])
    lines = [
        "LARDER — groceries at your door within the hour",
        "",
        f"Order    {order['id']}",
        f"Date     {placed:%-d %b %Y %H:%M}",
        f"Customer {order['email']}",
        "",
    ]
    for item in order["items"]:
        total = pounds(item["price_pence"] * item["qty"])
        lines.append(f"{item['qty']:3d} x {item['name']:<28} {item['unit']:<8} {total:>8}")
    lines += [
        "",
        f"{'Total':<43} {pounds(order['total_pence']):>8}",
        f"Paid by card ending {order['card_last4']}",
    ]
    return "\n".join(lines) + "\n"
