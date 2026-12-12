# Synthetic test slips (fake names/accounts, no bank logos), laid out like common Thai bank apps.
import sys, json
from playwright.sync_api import sync_playwright
OUT = sys.argv[1]
SLIPS = [
  ("scb", "#4e2a84", ["โอนเงินสำเร็จ", "5 ธ.ค. 2569 - 12:34", "จาก", "นาย สมมติ ทดสอบ", "xxx-xxx123-4", "ไปยัง", "นางสาว ตัวอย่าง ใจดี", "xxx-xxx987-6", "ธนาคารไทยพาณิชย์", "จำนวนเงิน", "250.00", "ค่าธรรมเนียม 0.00", "รหัสอ้างอิง: 202612051234ABC123"], {"amount": 250, "time": "12:34"}),
  ("bbl", "#1e4598", ["Transfer Successful", "05 Dec 2026, 09:15", "From", "MR SOMMUT TESTING", "xxx-x-x1234-x", "To", "MISS SAMPLE KINDLY", "Bangkok Bank", "xxx-x-x5678-x", "Amount", "1,200.00 THB", "Fee 0.00 THB", "Reference No. BBL20261205AB12"], {"amount": 1200, "time": "09:15"}),
  ("krungsri", "#f6c315", ["ทำรายการสำเร็จ", "05/12/2569 18:02", "จาก", "สมมติ ท.", "กรุงศรี xxx-x-x4321", "ไปยัง", "ร้านก๋วยเตี๋ยวลุงดำ", "จำนวน", "65.00 บาท", "เลขที่รายการ", "BAY261205180200XYZ"], {"amount": 65, "time": "18:02"}),
  ("ttb", "#0050f0", ["โอนเงินสำเร็จ", "5 ธ.ค. 69 07:45 น.", "ผู้โอน", "นาย สมมติ ทดสอบ", "ttb xxx-x-x2222-x", "ผู้รับ", "นาง ทดลอง ส่งของ", "xxx-x-x3333-x", "จำนวนเงิน", "3,500.00", "บาท", "หมายเหตุ ค่าห้อง"], {"amount": 3500, "time": "07:45"}),
  ("gsb", "#e4007f", ["ออมสิน", "การโอนเงินสำเร็จ", "05 ธ.ค. 2569 20:10", "จาก นาย สมมติ ทดสอบ", "ถึง นางสาว ตัวอย่าง ใจดี", "จำนวนเงิน 89.50 บาท", "รหัสอ้างอิง GSB12345678"], {"amount": 89.5, "time": "20:10"}),
  ("truemoney", "#ff6e00", ["TrueMoney Wallet", "จ่ายเงินสำเร็จ", "ร้าน 7-Eleven สาขาทดสอบ", "จำนวนเงิน", "฿42.00", "วันที่ 05/12/2026 13:20", "เลขที่รายการ 5012345678901"], {"amount": 42, "time": "13:20"}),
  ("promptpay", "#113566", ["พร้อมเพย์", "ชำระเงินสำเร็จ", "05 ธ.ค. 2569 11:11", "ชำระให้ ร้านกาแฟสมมติ", "จำนวน 75.00 บาท", "Ref 0012026120511110001"], {"amount": 75, "time": "11:11"}),
]
html = lambda col, lines: f"""<html><body style="margin:0;background:#f3f3f6;font-family:'Leelawadee UI','Tahoma',sans-serif">
<div style="width:380px;margin:0 auto;background:#fff;border-radius:18px;overflow:hidden">
<div style="height:70px;background:{col}"></div><div style="padding:22px 26px 30px;font-size:19px;line-height:1.9;color:#222">
{''.join(f'<div style="{"font-size:30px;font-weight:700" if any(c.isdigit() for c in l) and ("." in l and len(l) < 16) else ""}">{l}</div>' for l in lines)}
</div></div></body></html>"""
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=True); pg = b.new_page(viewport={"width": 380, "height": 900}, device_scale_factor=2)
    for name, col, lines, exp in SLIPS:
        pg.set_content(html(col, lines)); pg.locator("body > div").screenshot(path=f"{OUT}/{name}.png")
    b.close()
json.dump({n: e for n, _, _, e in SLIPS}, open(f"{OUT}/expected.json", "w"))
print("made", len(SLIPS))
