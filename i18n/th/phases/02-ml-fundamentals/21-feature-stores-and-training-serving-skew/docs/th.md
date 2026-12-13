# Feature Store และ Training-Serving Skew (Feature Stores and Training-Serving Skew)

> Feature หนึ่งตัวมีนิยามเดียวแต่มีผู้อ่านสองฝั่ง คือการเทรนอ่านประวัติของมัน ณ เวลาของแต่ละ label ส่วน serving อ่านค่าล่าสุดของมัน เมื่อสองฝั่งอ่านออกมาไม่ตรงกัน โมเดลก็จะเห็น input ที่มันไม่เคยถูกเทรนมาก่อน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 2, Lessons 08 (Feature Engineering), 13 (ML Pipelines), 15 (Time Series), and 19 (ML System Design)
**Time:** ~100 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย offline store, online store, entity, event timestamp และ TTL รวมถึงหน้าที่ของแต่ละตัว
- เขียน point-in-time correct join และแสดงให้เห็นว่า naive join คัดลอกค่าในอนาคตเข้าไปในข้อมูลเทรนได้อย่างไร
- ระบุสาเหตุสี่ประการของ training-serving skew ได้แก่ สองเส้นทางโค้ด, feature ที่เก่า, ค่า default ที่ต่างกัน และ time travel
- สร้าง feature registry ที่นิยามเดียวป้อนให้ทั้งเส้นทางการเทรนและเส้นทาง serving
- Backfill feature ใหม่ย้อนหลังไปยังวันที่ผ่านมาโดยไม่อ่านข้อมูลที่เกิดหลังแต่ละวันนั้น
- ตรวจจับ skew โดยเปรียบเทียบ feature ที่ log ไว้ตอน serving กับผลจากเส้นทางการเทรนสำหรับ entity และเวลาเดียวกัน

## ปัญหา (The Problem)

ทีมหนึ่งสร้างโมเดล churn แต่ละ label บอกว่าผู้ใช้ไม่มีการซื้อใดๆ ในช่วง 30 วันหลังวันของ label ทีมนำ label ไป join กับตาราง feature ของผู้ใช้ด้วย `user_id` แล้วเทรนกฎตัวหนึ่งบน `days_since_last_purchase` ค่า accuracy แบบ offline อยู่ที่ 0.948

เมื่อใช้งานจริง โมเดลทำงานแย่กว่าโมเดลรุ่นเก่าที่เรียบง่ายกว่า ตาราง feature เก็บค่าล่าสุดของผู้ใช้แต่ละคน ซึ่งเป็นค่าที่ได้มาหลังวันของ label หลายสัปดาห์ ผู้ใช้ที่ซื้อครั้งสุดท้ายในวันที่ 115 จะแสดงค่า 60 วันที่ไม่ได้ซื้อใน snapshot วันที่ 175 ซึ่งหมายความว่า feature มีคำตอบอยู่ในตัวแล้ว ขณะเดียวกัน อีกทีมหนึ่งเขียน serving feature ขึ้นใหม่ในอีก service หนึ่ง หน้าต่าง 30 วันของทีมนั้นนับเกินมาหนึ่งวัน และค่า default ของผู้ใช้ใหม่คือ -1 แทนที่จะเป็น 365

ข้อบกพร่องทั้งสองมีสาเหตุเดียวกัน คือการเทรนกับ serving คำนวณ "feature เดียวกัน" ด้วยวิธีที่ต่างกันสองแบบ บทเรียนนี้สร้างส่วนประกอบของ feature store ตั้งแต่ศูนย์ คุณจะเขียน registry, backfill, point-in-time join, online store ที่มี TTL และตัวตรวจ skew เดโมจะทำให้ข้อบกพร่องทั้งสองเกิดซ้ำด้วยตัวเลข

## แนวคิด (The Concept)

### ผู้อ่านสองฝั่งของ feature เดียวกัน

การเทรนและ serving ขอ feature ในรูปแบบที่ต่างกัน:

| คุณสมบัติ | การเทรน (offline) | Serving (online) |
|---|---|---|
| คำถาม | "ค่าของ (entity, เวลา) จำนวน 10 ล้านคู่แต่ละคู่คือเท่าไร" | "ค่าของ entity นี้ ณ ตอนนี้คือเท่าไร" |
| เวลา | จุดหลายจุดในอดีต | ปัจจุบัน |
| ปริมาณ | หลายล้านแถวต่อ job | หนึ่งแถวต่อ request |
| Latency | หลายนาทียังยอมรับได้ | ไม่กี่มิลลิวินาที |
| การจัดเก็บ | Offline store: ประวัติเต็มพร้อม timestamp ในไฟล์แบบ columnar หรือ warehouse | Online store: ค่าล่าสุดของแต่ละ entity ใน key-value database |

Feature store เก็บทั้งสอง store ให้เต็มจากชุดนิยาม feature ชุดเดียวกัน Materialization คืองานที่คัดลอกค่าล่าสุดจาก offline store ไปยัง online store

```mermaid
flowchart LR
    R[Raw events] --> D[Feature definitions<br/>in the registry]
    D --> O[Offline store<br/>history with timestamps]
    O --> J[Point-in-time join<br/>with labels]
    J --> T[Training set]
    O --> M[Materialize]
    M --> N[Online store<br/>latest value per entity]
    N --> S[Serving request]
    S --> L[Logged features]
    L --> K[Skew check]
    J --> K
```

### Entity, timestamp และ TTL

มีสี่คำที่อธิบายทุกแถวของ feature:

- **Entity** คือ key ที่ feature ใช้อธิบาย เช่น `user_id` หรือ `card_id`
- **Event timestamp** คือเวลาที่ค่านั้นกลายเป็นจริง จำนวนการซื้อ "ณ วันที่ 14" มี event timestamp เป็นวันที่ 14
- **Created timestamp** คือเวลาที่ระบบเขียนแถวนั้น backfill ที่รันวันนี้จะเขียนแถวที่มี event timestamp เก่าแต่มี created timestamp ใหม่
- **TTL (time to live)** คืออายุสูงสุดของค่า ค่าที่เก่ากว่า TTL จะถือว่าหายไป และผู้อ่านจะใช้ค่า default แทน

กลุ่ม feature ที่มี entity, แหล่งข้อมูล และ TTL เดียวกันมักถูกเรียกว่า feature view

### Point-in-time correct join

แถวการเทรนจับคู่ label กับค่า feature ที่มีอยู่ ณ เวลาของ label Point-in-time join ทำแบบนี้กับทุก label:

1. หาแถว feature ของ entity เดียวกัน
2. เก็บแถวที่ event timestamp อยู่ก่อนหรือเท่ากับ timestamp ของ label
3. เลือกแถวที่ล่าสุดในบรรดาแถวเหล่านั้น
4. ตัดทิ้งถ้า timestamp ของ label ลบด้วย event timestamp ของแถวนั้นมากกว่า TTL

นี่คือผู้ใช้หนึ่งคน label ณ วันที่ 16 และแถว feature รายสัปดาห์:

| วันของแถว feature | `purchases_30d` | Point-in-time join | Naive join บน `user_id` |
|---|---|---|---|
| 7 | 4 | | |
| 14 | 3 | เลือก | |
| 21 | 1 | อนาคต | |
| 28 | 0 | อนาคต | เลือก |

Label ถามว่าผู้ใช้จะซื้ออะไรในวันที่ 17 ถึง 46 หรือไม่ แถววันที่ 28 มีการนับวันเงียบหลังวันของ label อยู่แล้ว มันแสดง 0 การซื้อเพราะผู้ใช้หยุดซื้อ ซึ่งคือเหตุการณ์ที่ label วัดอยู่ Naive join จึงคัดลอกคำตอบเข้าไปอยู่ใน input

เราแบ่งข้อมูลตามเวลาในบทเรียน time-series ด้วยเหตุผลเดียวกัน Point-in-time join นำกฎนั้นมาใช้กับทุกแถว แทนที่จะใช้กับจุดแบ่งเพียงจุดเดียว

### สาเหตุของ training-serving skew

Rules of Machine Learning ของ Google นิยาม training-serving skew ว่าเป็นความแตกต่างระหว่างประสิทธิภาพตอนเทรนกับประสิทธิภาพตอน serving โดยระบุสาเหตุสามข้อ ได้แก่ การจัดการข้อมูลที่ต่างกันในสอง pipeline, ข้อมูลที่เปลี่ยนไประหว่างการเทรนกับ serving และ feedback loop ใน feature pipeline มีสี่สาเหตุที่เป็นรูปธรรมซ้ำแล้วซ้ำอีก:

| สาเหตุ | สิ่งที่เกิดขึ้น | ตัวอย่างจากเดโม |
|---|---|---|
| สองเส้นทางโค้ด | การเทรนกับ serving คำนวณ feature ด้วยโค้ดที่ต่างกัน | หน้าต่างของ serving รวมวันที่ `now - 30` แต่หน้าต่างของการเทรนไม่รวม |
| Feature ที่เก่า | ค่าที่ serving อ่านมีอายุต่างจากค่าที่การเทรนใช้ | การเทรนอ่าน snapshot รายสัปดาห์ ส่วน service ใหม่คำนวณค่าสดใหม่ |
| ค่า default ที่ต่างกัน | สองเส้นทางเติมค่าที่หายไปต่างกัน | การเทรนใช้ 365 สำหรับ "ยังไม่เคยซื้อ" ส่วน serving ใช้ -1 |
| Time travel | การเทรนอ่านค่าที่เกิดหลังเวลาของ label | Naive join อ่าน snapshot ล่าสุดสำหรับทุก label |

กฎข้อที่ 32 ของคู่มือเดียวกันบอกให้นำโค้ดกลับมาใช้ซ้ำระหว่าง pipeline การเทรนกับ pipeline ของ serving เท่าที่ทำได้ Feature store ทำตามกฎนี้ด้วยนิยามเดียวที่ทั้งสองเส้นทางเรียกใช้

### Feature registry

Registry คือแคตตาล็อกของนิยาม feature แต่ละรายการมีชื่อ, entity, แหล่งข้อมูล, การแปลงข้อมูล, หน้าต่าง, ค่า default, TTL, เจ้าของ, เวอร์ชัน และคำอธิบาย

มีสองกฎที่ทำให้มันปลอดภัย:

- ทั้งสองเส้นทางอ่านนิยามจาก registry ไม่มี service ใดเก็บสำเนาส่วนตัวของการแปลงข้อมูล
- การเปลี่ยนนิยามจะสร้างเวอร์ชันใหม่ เวอร์ชันเก่ายังคงอยู่ ดังนั้นโมเดลเก่ายังคงได้ feature ที่มันใช้เทรน

### Backfill

Feature ใหม่ไม่มีประวัติ แต่การเทรนต้องการค่าของมันที่ทุกเวลา label ในอดีต Backfill รันนิยามที่แต่ละวันที่ผ่านมา และเขียนหนึ่งแถวต่อหนึ่ง entity ต่อหนึ่งวันที่ การรันแต่ละครั้งอ่านเฉพาะเหตุการณ์ที่มี timestamp อยู่ก่อนหรือเท่ากับวันที่ของมัน

Backfill ใช้ compute ที่เพิ่มขึ้นตามจำนวน entity คูณจำนวนวันที่ และยังนำมาซึ่ง leak ที่ละเอียดอ่อนด้วย Backfill ที่รันวันนี้เขียนแถวที่มี event timestamp เก่า แต่มันอาจอ่านข้อมูลที่มาถึงช้าหรือถูกแก้ไขภายหลัง Point-in-time join ที่เข้มงวดจะตรวจด้วยว่า created timestamp อยู่ก่อนหรือเท่ากับเวลาของ label

### การตรวจจับ skew

กฎข้อที่ 29 ของคู่มือเดียวกันบอกให้ log feature ตอน serving แล้วนำไปใช้ในการเทรน แม้ตัวอย่างที่ log ไว้จะน้อย คุณก็ตรวจความสอดคล้องได้ เปรียบเทียบค่าที่ log ไว้แต่ละค่ากับค่าที่เส้นทางการเทรนให้สำหรับ entity และเวลาเดียวกัน สำหรับแต่ละ feature ให้รายงานสัดส่วนของค่าที่ไม่ตรงกันและค่าผลต่างสัมบูรณ์เฉลี่ย

เพื่อหาสาเหตุ ให้เปรียบเทียบสามคู่:

1. Online store เทียบกับ training join ทดสอบทั้งระบบและควรแสดง skew เป็นศูนย์
2. การคำนวณสดเทียบกับ training join แยกปัญหาเรื่องความเก่าออกมา
3. เส้นทางโค้ดที่สองเทียบกับการคำนวณสด แยกปัญหาความต่างของโค้ด เช่น หน้าต่างและค่า default ออกมา

```figure
mlprod-pit-join
```
## สร้างเอง (Build It)

โค้ดใน `code/main.py` ใช้เฉพาะไลบรารีมาตรฐานของ Python เท่านั้น เวลาเป็นจำนวนเต็มของวัน งาน batch รายสัปดาห์จะเขียน feature snapshot ในวันที่ 7, 14 และต่อเนื่องไปจนถึงวันที่ 175

### ขั้นที่ 1: นิยาม feature และ registry

`FeatureDefinition` เก็บการแปลงข้อมูลในรูปของข้อมูล ได้แก่ aggregate, window และค่า default เมธอด `compute` ของมันจะไม่อ่าน event ใดๆ หลัง `as_of`

```python
@dataclass(frozen=True)
class FeatureDefinition:
    name: str
    entity: str
    aggregate: str
    window_days: int | None
    default: float
    version: int = 1
    owner: str = "growth-team"
    description: str = ""

    def compute(self, events: list[Event], as_of: int) -> float:
        visible = [e for e in events if e.day <= as_of]
        if self.window_days is not None:
            visible = [e for e in visible if e.day > as_of - self.window_days]
        if self.aggregate == "count":
            return float(len(visible))
        if self.aggregate == "sum":
            return round(sum(e.amount for e in visible), 2)
        if self.aggregate == "days_since_last":
            return float(as_of - max(e.day for e in visible)) if visible else self.default
        raise ValueError(f"unknown aggregate {self.aggregate!r}")
```

`FeatureRegistry.register` ยอมรับนิยามเดิมซ้ำได้สองครั้ง แต่จะปฏิเสธนิยามที่ต่างออกไปแต่ใช้ชื่อและเวอร์ชันเดียวกัน `fill_defaults` ทำให้ทั้งสองเส้นทางใช้ค่า default เดียวกันเมื่อค่าหาย

โมเดลจะ pin นิยามด้วย reference เช่น `spend_30d@1` `compute` และ `fill_defaults` จะ resolve reference นั้น ส่วนชื่อที่ไม่มี `@` จะอ่านเวอร์ชันล่าสุด reference ที่มี `@` แต่ไม่มีหมายเลขเวอร์ชันจะยก `ValueError` ขึ้นมา เพื่อไม่ให้การพิมพ์ผิดอ่านเวอร์ชันล่าสุดโดยไม่มีคำเตือน reference ยังเป็น key ของทุกแถวที่เก็บไว้ ดังนั้นการ backfill, online store และการอ่านตอน serving จึงใช้นิยามที่ pin ไว้เดียวกันทั้งหมด

### ขั้นที่ 2: Backfill offline store

```python
def backfill(registry: FeatureRegistry, names: list[str], events: list[Event], days: list[int]) -> list[FeatureRow]:
    rows = []
    for entity, entity_events in sorted(group_events(events).items()):
        for day in days:
            rows.append(FeatureRow(entity, day, registry.compute(names, entity_events, day)))
    return rows
```

เดโมจะ backfill feature สามตัวให้ผู้ใช้ 299 คนในวันที่ snapshot 25 วัน ได้ทั้งหมด 7475 แถว

### ขั้นที่ 3: Point-in-time join

เรียงแถวของแต่ละ entity ตามวันเพียงครั้งเดียว สำหรับแต่ละ label `bisect_right` จะหาแถวสุดท้ายที่วันเท่ากับหรือก่อนวันของ label การตรวจ TTL จะทิ้งแถวที่เก่าเกินไป

```python
def point_in_time_join(labels: list[LabelRow], rows: list[FeatureRow], ttl_days: int | None = None) -> list[JoinedRow]:
    by_entity: dict[str, list[FeatureRow]] = defaultdict(list)
    for row in rows:
        by_entity[row.entity].append(row)
    days_index = {}
    for entity, entity_rows in by_entity.items():
        entity_rows.sort(key=lambda r: r.day)
        days_index[entity] = [r.day for r in entity_rows]
    joined = []
    for label in labels:
        days = days_index.get(label.entity, [])
        pos = bisect.bisect_right(days, label.day) - 1
        match = by_entity[label.entity][pos] if pos >= 0 else None
        if match is not None and ttl_days is not None and label.day - match.day > ttl_days:
            match = None
        joined.append(JoinedRow(
            label.entity, label.day, label.label,
            match.day if match else None, match.values if match else None,
        ))
    return joined
```

### ขั้นที่ 4: วัดการรั่วจาก naive join

`naive_latest_join` join ด้วย entity เพียงอย่างเดียว ดังนั้นมันจะคืนแถวใหม่ล่าสุดของทุก label เดโมสร้าง label ในวันที่ 100, 120 และ 140 แล้ว fit กฎ feature เดียวบนแต่ละชุดข้อมูลเทรน จากนั้นทดสอบกฎทั้งสองบน label ของวันที่ 145 โดยใช้ feature แบบ point-in-time:

```console
  naive join used a snapshot from after the label day for 100% of rows
  offline accuracy, naive join: 0.948 (rule: idle > 53 days)
  offline accuracy, PIT join:   0.893 (rule: idle > 19 days)
  accuracy on day 145, trained with naive join: 0.763
  accuracy on day 145, trained with PIT join:   0.876
```

naive join ดูดีกว่าตอนออฟไลน์ คือ 0.948 เทียบกับ 0.893 แต่บนข้อมูลใหม่กลับแย่กว่า คือ 0.763 เทียบกับ 0.876 feature ที่รั่วทำให้ threshold ที่ fit ได้ขยับจาก 19 เป็น 53 วันที่ไม่มีการใช้งาน

### ขั้นที่ 5: Online store และ materialization

online store เก็บหนึ่งแถวต่อหนึ่ง entity และจะปฏิเสธแถวที่เก่ากว่า TTL `materialize` เขียนเฉพาะแถวที่มีวันอยู่ที่หรือก่อนเวลาที่ job ทำงาน

```python
class OnlineStore:
    def __init__(self, ttl_days: int):
        self.ttl_days = ttl_days
        self._latest: dict[str, FeatureRow] = {}

    def write(self, row: FeatureRow) -> None:
        current = self._latest.get(row.entity)
        if current is None or row.day >= current.day:
            self._latest[row.entity] = row

    def read(self, entity: str, now: int) -> dict[str, float] | None:
        row = self._latest.get(entity)
        if row is None or row.day > now or now - row.day > self.ttl_days:
            return None
        return dict(row.values)
```

เมื่อ TTL เป็น 10 วัน การอ่านในวันที่ 145 จะได้แถวของวันที่ 140 การอ่านในวันที่ 160 โดยไม่มีการ materialize ใหม่จะได้ค่า default เพราะแถวนั้นมีอายุ 20 วันแล้ว

### ขั้นที่ 6: การตรวจ skew

`detect_skew` เปรียบเทียบสองมุมมองที่ใช้ `(entity, day)` เป็น key โดยจะรายงานอัตราความไม่ตรงกันและค่าผลต่างสัมบูรณ์เฉลี่ยของแต่ละ feature และจะ flag feature เมื่อมีค่ามากกว่า 1 เปอร์เซ็นต์ที่ต่างกัน ถ้าสองมุมมองมี key ไม่เหมือนกันหรือไม่มี key เลย `ValueError` จะถูกยกขึ้นมา request ที่หายไปสามารถซ่อน skew ได้ และการตรวจที่ไม่มี request ก็จะไม่แสดงอะไรเลย

```python
def detect_skew(
    training: dict[tuple[str, int], dict[str, float]],
    serving: dict[tuple[str, int], dict[str, float]],
    features: list[str],
    tolerance: float = 1e-6,
    max_mismatch_rate: float = 0.01,
) -> list[SkewReport]:
    if set(training) != set(serving):
        raise ValueError(f"{len(set(training) ^ set(serving))} keys are in only one view: log and compare the same requests")
    if not training:
        raise ValueError("no requests to compare")
    keys = sorted(training)
    reports = []
    for feature in features:
        diffs = [abs(training[k][feature] - serving[k][feature]) for k in keys]
        mismatches = sum(1 for d in diffs if d > tolerance)
        rate = mismatches / len(keys)
        mean_diff = sum(diffs) / len(keys)
        reports.append(SkewReport(feature, len(keys), rate, mean_diff, rate > max_mismatch_rate))
    return reports
```

เดโมจะ log request ในวันที่ 141 ถึง 150 และรันการเปรียบเทียบทั้งสามแบบจากส่วนแนวคิด pool ของ request มีผู้ใช้ใหม่ 20 คนที่ยังไม่มีประวัติ

```bash
python3 code/main.py
npx tsx code/main.ts
```

```console
=== Skew checks on 383 logged requests, days 141 to 150 ===
  online store read  vs  training join (one definition, same snapshots)
    ok   days_since_last_purchase   mismatch   0.0%  mean |diff|    0.00
    ok   purchases_30d              mismatch   0.0%  mean |diff|    0.00
    ok   spend_30d                  mismatch   0.0%  mean |diff|    0.00
  fresh compute      vs  training join (staleness only)
    SKEW days_since_last_purchase   mismatch  83.0%  mean |diff|    2.77
    SKEW purchases_30d              mismatch  30.5%  mean |diff|    0.38
    SKEW spend_30d                  mismatch  37.1%  mean |diff|   16.77
  second code path   vs  fresh compute (code differences only)
    SKEW days_since_last_purchase   mismatch   5.5%  mean |diff|   20.07
    SKEW purchases_30d              mismatch  12.5%  mean |diff|    0.13
    SKEW spend_30d                  mismatch  12.5%  mean |diff|    5.09
```

อ่านสามบล็อกตามลำดับ:

- **นิยามเดียว snapshot เดียวกัน** online store และ training join อ่านแถวที่ materialize แล้วชุดเดียวกัน ดังนั้น skew จึงเป็นศูนย์
- **ความเก่าของข้อมูล** ค่าที่สดใหม่จะต่างจาก snapshot รายสัปดาห์ในหลาย request ข้อมูลที่สดกว่าไม่ได้ดีกว่าโดยอัตโนมัติในกรณีนี้ เพราะโมเดลเรียนรู้จากค่าที่เก่าได้ถึงหกวัน
- **ความต่างของโค้ด** เส้นทางโค้ดที่สองต่างกันใน 12.5 เปอร์เซ็นต์ของค่า window count เพราะ window ของมันมีหนึ่งวันเพิ่มเข้ามา ความต่างของ `days_since_last_purchase` เกิดขึ้นเฉพาะกับผู้ใช้ใหม่ แต่ผลต่างมีค่ามาก คือ -1 เทียบกับ 365

## นำไปใช้จริง (Use It)

Feast เป็น feature store แบบโอเพนซอร์ส แต่ละส่วนของโค้ดที่สร้างเองมีสิ่งที่เทียบเท่าใน Feast:

| สร้างเอง | Feast |
|---|---|
| `FeatureDefinition`, `FeatureRegistry` | `Entity`, `FeatureView` และ `Field` ใน feature repository ที่ลงทะเบียนด้วย `feast apply` |
| ประวัติ `FeatureRow` | offline store เช่น `FileSource` บนไฟล์ Parquet หรือตารางใน warehouse |
| `point_in_time_join` พร้อม TTL | `store.get_historical_features(entity_df=..., features=[...])` |
| `materialize` | `feast materialize-incremental <end time>` |
| `OnlineStore.read` | `store.get_online_features(features=[...], entity_rows=[...])` |
| การตรวจ created timestamp | `created_timestamp_column` บน source และ `filter_by_created_timestamp=True` |

นิยามจะหน้าตาแบบนี้ โค้ดนี้ทำตาม Feast quickstart และไม่จำเป็นต่อการรันบทเรียนนี้

```python
from datetime import timedelta

from feast import Entity, FeatureView, Field, FileSource
from feast.types import Float32, Int64

user = Entity(name="user", join_keys=["user_id"])

user_activity_source = FileSource(
    name="user_activity_source",
    path="data/user_activity.parquet",
    timestamp_field="event_timestamp",
    created_timestamp_column="created",
)

user_activity = FeatureView(
    name="user_activity",
    entities=[user],
    ttl=timedelta(days=10),
    schema=[
        Field(name="purchases_30d", dtype=Int64),
        Field(name="spend_30d", dtype=Float32),
        Field(name="days_since_last_purchase", dtype=Int64),
    ],
    source=user_activity_source,
)
```

จากนั้นทั้งการเทรนและ serving จะอ่าน feature view เดียวกัน:

```python
from feast import FeatureStore

store = FeatureStore(repo_path=".")

training_df = store.get_historical_features(
    entity_df=labels_df,
    features=["user_activity:purchases_30d", "user_activity:days_since_last_purchase"],
    filter_by_created_timestamp=True,
).to_df()

online = store.get_online_features(
    features=["user_activity:purchases_30d", "user_activity:days_since_last_purchase"],
    entity_rows=[{"user_id": 42}],
).to_dict()
```

`labels_df` เก็บหนึ่งแถวต่อหนึ่ง label พร้อม `user_id`, `event_timestamp` และ label เอกสารของ Feast ระบุว่า TTL สัมพันธ์กับ timestamp ของแต่ละแถวใน entity dataframe ไม่ใช่กับเวลาที่ทำ query ซึ่งตรงกับการตรวจ TTL ใน `point_in_time_join` หน้าเดียวกันยังอธิบาย `filter_by_created_timestamp=True` ซึ่งป้องกันไม่ให้ค่าที่ backfill ไว้รั่วเข้าไปในข้อมูลเทรน ไม่ใช่ทุก offline store จะรองรับตัวเลือกนี้ store ที่ไม่รองรับจะยก error แทนที่จะเพิกเฉยต่อตัวเลือก

Tecton, Hopsworks และ feature store ในแพลตฟอร์ม ML ของคลาวด์ขนาดใหญ่ ใช้การแบ่ง offline และ online store แบบเดียวกัน สำหรับการตรวจ skew TensorFlow Data Validation สามารถเปรียบเทียบข้อมูลเทรนกับข้อมูล serving เพื่อตรวจจับ skew ได้ Breck และคณะอธิบายระบบ data validation ใน TFX ซึ่งเป็นแพลตฟอร์ม ML แบบ end-to-end ของ Google รวมถึง training-serving skew

## นำไปใช้ให้เกิดผล (Ship It)

บทเรียนนี้สร้าง `outputs/skill-feature-skew-audit.md` skill นี้ตรวจ feature pipeline หา time travel และ training-serving skew โดยไล่ดู join, นิยาม, ค่า default, ความสดใหม่ของแต่ละเส้นทาง และการ log ที่การตรวจ skew ต้องใช้

## แบบฝึกหัด (Exercises)

1. เปลี่ยนช่วง snapshot จาก 7 วันเป็น 1 วัน รันการเปรียบเทียบความเก่าของข้อมูลใหม่ และอธิบายผลลัพธ์
2. ตั้ง TTL เป็น 3 วัน นับจำนวนแถวของการเทรนที่เสีย feature และได้ค่า default
3. เพิ่ม created day ให้ `FeatureRow` ทำให้ join ไม่สนใจแถวที่เขียนหลังวันของ label
4. ลงทะเบียน `spend_7d` เป็นเวอร์ชัน 2 ของ `spend_30d` backfill แล้วพิมพ์ทั้งสองเวอร์ชันจาก registry
5. แก้ `legacy_serving_features` จนการตรวจ skew ครั้งที่สามผ่าน แล้วแสดงรายการการเปลี่ยนแปลงทุกจุด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมาย |
|------|----------------|----------------------|
| Feature store | "ฐานข้อมูลสำหรับ feature" | ระบบที่คำนวณ feature จากชุดนิยามเดียว แล้วส่งให้ทั้งการเทรนและ serving |
| Offline store | "ข้อมูลสำหรับเทรน" | ประวัติ feature ทั้งหมดพร้อม event timestamp ที่ job เทรนและ backfill อ่าน |
| Online store | "แคชของ feature" | ค่าล่าสุดของแต่ละ entity ที่ serving path อ่านภายในหลักมิลลิวินาที |
| Entity | "ไอดี" | key ที่ feature อธิบาย เช่น ผู้ใช้หรือบัตร |
| Event timestamp | "เวลาที่เกิดขึ้น" | เวลาที่ค่า feature กลายเป็นจริง |
| Point-in-time join | "as-of join" | join ที่จับคู่แต่ละ label กับแถว feature ล่าสุดที่เกิดขึ้นเท่ากับหรือก่อนเวลาของ label |
| TTL | "หมดอายุ" | อายุสูงสุดของค่า feature ก่อนที่ผู้อ่านจะถือว่าไม่มีค่านั้น |
| Materialization | "ซิงก์ไป online" | job ที่คัดลอกค่า feature ล่าสุดจาก offline store ไป online store |
| Backfill | "คำนวณประวัติ" | รันนิยาม feature ย้อนหลังเพื่อสร้างประวัติของมัน |
| Training-serving skew | "มันทำงานได้ตอนออฟไลน์" | ความต่างของ feature หรือพฤติกรรมระหว่างการเทรนกับตอน serving |

## อ่านเพิ่มเติม (Further Reading)

- [Feast, Point-in-time joins](https://docs.feast.dev/getting-started/concepts/point-in-time-joins): TTL semantics และตัวกรอง created timestamp
- [Feast documentation](https://docs.feast.dev/): feature view, offline store, online store และ materialization
- [Google, Rules of Machine Learning](https://developers.google.com/machine-learning/guides/rules-of-ml): กฎเรื่อง training-serving skew ตั้งแต่ Rule #29 ถึง Rule #37
- [Breck และคณะ, Data Validation for Machine Learning (SysML 2019)](https://research.google/pubs/data-validation-for-machine-learning/): data validation ที่ Google รวมถึง training-serving skew
- [TensorFlow Data Validation guide](https://www.tensorflow.org/tfx/guide/tfdv): การตรวจ schema, การตรวจจับ skew และการตรวจจับ drift
- [Sculley และคณะ, Hidden Technical Debt in Machine Learning Systems (NeurIPS 2015)](https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html): dependency ของข้อมูลและหนี้ทางเทคนิคของ pipeline รอบโมเดล
