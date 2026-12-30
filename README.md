# Thailand Through the Lens

เกมถ่ายภาพและสำรวจวัดอรุณกับวัดพระแก้วในแบบ 3D เล่นได้ที่ https://goldenim.github.io/Thailand-Through-the-Lens/

ผังเมืองและแม่น้ำใช้ข้อมูลจาก © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) สัญญาอนุญาต ODbL (`src/data/riverside.json`)

## โฟลเดอร์

| ที่อยู่ | เก็บอะไร |
|---|---|
| `src/core/` | ระบบกล้อง แสง การเดิน โดรน การสแกน |
| `src/world/` | โมเดลและฉากของสองวัด |
| `src/data/` | เนื้อหาและข้อมูลวิจัยที่เกมอ่าน |
| `src/ui/` | หน้าจอ สมุดสะสม หน้าศึกษา |
| `play/` | ตัวเกมที่ build แล้ว ใช้เปิดบนเว็บ |
| `docs/research/` | คู่มือวิจัยและสถานะการตรวจข้อมูล |
| `docs/asset-evidence.md` | วัตถุแต่ละชิ้นอ้างอิงภาพใด |
| `docs/build-notes.md` | บันทึกการตัดสินใจ |
| `docs/design/` | เอกสารออกแบบ (ในเครื่องเท่านั้น) |
| `references/` | ภาพอ้างอิง 217 ภาพ (ในเครื่องเท่านั้น) |

## คำสั่ง

- `npm install` ติดตั้งครั้งแรก
- `npm run dev` เปิดเกมระหว่างแก้
- `npm run build` สร้างเกมลง `play/`
