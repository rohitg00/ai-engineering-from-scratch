# การเรียนรู้แบบไม่มีผู้สอน (Unsupervised Learning)

> ไม่มี label ไม่มีครูสอน อัลกอริทึมจะค้นหาโครงสร้างด้วยตัวมันเอง

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1 (Norms & Distances, Probability & Distributions), Phase 2 Lessons 1-6
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน K-Means, DBSCAN และ Gaussian Mixture Models ตั้งแต่ศูนย์ และเปรียบเทียบพฤติกรรมการจัดกลุ่มของแต่ละตัว
- ประเมินคุณภาพของคลัสเตอร์ด้วย silhouette score และ elbow method เพื่อเลือกค่า K ที่เหมาะสม
- อธิบายว่าเมื่อไหร่ DBSCAN ทำงานได้ดีกว่า K-Means และระบุว่าอัลกอริทึมใดจัดการคลัสเตอร์ที่ไม่เป็นทรงกลมและ outlier ได้
- สร้าง anomaly detection pipeline โดยใช้วิธีการจัดกลุ่มเพื่อระบุจุดข้อมูลที่เบี่ยงเบนไปจากรูปแบบปกติ

## ปัญหา (The Problem)

ทุกบทเรียน ML ที่ผ่านมาสมมติว่าข้อมูลมี label: "นี่คือ input และนี่คือ output ที่ถูกต้อง" ในโลกจริง label มีราคาแพง โรงพยาบาลมีข้อมูลผู้ป่วยหลายล้านรายการ แต่ไม่มีใครติดป้ายหมวดโรคให้แต่ละรายการด้วยมือ เว็บ e-commerce มี session ของผู้ใช้หลายล้าน แต่ไม่มีใครติด label กลุ่มลูกค้าด้วยมือ ทีมความปลอดภัยมี network log แต่ไม่มีใครระบุทุกความผิดปกติไว้

Unsupervised learning ค้นหารูปแบบโดยไม่ต้องบอกก่อนว่าให้มองหาอะไร มันจัดกลุ่มจุดข้อมูลที่คล้ายกัน ค้นพบโครงสร้างที่ซ่อนอยู่ และดึงความผิดปกติขึ้นมา ถ้า supervised learning เปรียบได้กับการเรียนจากหนังสือเรียนที่มีเฉลยท้ายเล่ม unsupervised learning ก็เหมือนการจ้องข้อมูลดิบไปเรื่อย ๆ จนรูปแบบต่าง ๆ ปรากฏขึ้นมาเอง

ข้อจำกัดคือ ถ้าไม่มี label คุณจะวัดคำตอบ "ถูก" หรือ "ผิด" ได้โดยตรงไม่ได้ คุณจึงต้องใช้เครื่องมือต่างออกไปเพื่อประเมินว่าโครงสร้างที่อัลกอริทึมค้นพบนั้นมีความหมายจริงหรือไม่

## แนวคิด (The Concept)

### Clustering: การจัดกลุ่มสิ่งที่คล้ายกันเข้าด้วยกัน

Clustering คือการกำหนดจุดข้อมูลแต่ละจุดให้อยู่ในกลุ่ม (cluster) โดยให้จุดที่อยู่ในกลุ่มเดียวกันมีความคล้ายกันมากกว่าจุดในกลุ่มอื่น คำถามสำคัญเสมอคือ "คล้ายกัน" หมายความว่าอะไร

```mermaid
flowchart LR
    A[Raw Data] --> B{Choose Method}
    B --> C[K-Means]
    B --> D[DBSCAN]
    B --> E[Hierarchical]
    B --> F[GMM]
    C --> G[Flat, spherical clusters]
    D --> H[Arbitrary shapes, noise detection]
    E --> I[Tree of nested clusters]
    F --> J[Soft assignments, elliptical clusters]
```

### K-Means: เครื่องมือหลักที่ใช้บ่อยที่สุด

K-Means แบ่งข้อมูลออกเป็น K คลัสเตอร์พอดี แต่ละคลัสเตอร์มี centroid (จุดศูนย์กลางมวล) และทุกจุดจะอยู่กับ centroid ที่ใกล้ที่สุด

อัลกอริทึมของ Lloyd:

1. สุ่มเลือก K จุดเป็น centroid เริ่มต้น
2. กำหนดจุดข้อมูลแต่ละจุดให้อยู่กับ centroid ที่ใกล้ที่สุด
3. คำนวณ centroid ของแต่ละกลุ่มใหม่ โดยใช้ค่าเฉลี่ยของจุดที่อยู่ในกลุ่มนั้น
4. ทำขั้นที่ 2-3 ซ้ำจนกว่าการกำหนดกลุ่มจะไม่เปลี่ยนแปลงอีก

ฟังก์ชันเป้าหมาย (inertia) วัดผลรวมของระยะทางกำลังสองจากแต่ละจุดไปยัง centroid ที่ถูกกำหนดให้ K-Means ทำให้ค่านี้น้อยที่สุด แต่จะได้เพียง local minimum เท่านั้น การกำหนดค่าเริ่มต้นที่ต่างกันอาจให้ผลลัพธ์ที่ต่างกันได้

### การเลือกค่า K

มีสองวิธีมาตรฐาน:

**Elbow method:** รัน K-Means สำหรับ $K = 1, 2, 3, \ldots, n$ พล็อตค่า inertia เทียบกับ K แล้วมองหา "จุดข้อศอก" ซึ่งเป็นจุดที่การเพิ่มคลัสเตอร์ไม่ช่วยลด inertia ได้มากอีกต่อไป

**Silhouette score:** สำหรับแต่ละจุด ให้วัดว่ามันคล้ายกับคลัสเตอร์ของตัวเอง ($a$) มากกว่าหรือน้อยกว่าคลัสเตอร์อื่นที่ใกล้ที่สุด ($b$) silhouette coefficient คือ $(b - a) / \max(a, b)$ มีค่าตั้งแต่ -1 (อยู่ผิดคลัสเตอร์) ถึง +1 (จัดกลุ่มได้ดี) แล้วหาค่าเฉลี่ยของทุกจุดเพื่อได้คะแนนรวมทั้งชุดข้อมูล

### DBSCAN: การจัดกลุ่มตามความหนาแน่น

K-Means สมมติว่าคลัสเตอร์เป็นทรงกลมและต้องกำหนด K ล่วงหน้า ส่วน DBSCAN ไม่ทำข้อสมมติทั้งสองข้อ มันหาคลัสเตอร์จากบริเวณที่หนาแน่น ซึ่งถูกคั่นด้วยบริเวณที่เบาบาง

มีพารามิเตอร์สองตัว:
- **eps**: รัศมีของย่านใกล้เคียง
- **min_samples**: จำนวนจุดขั้นต่ำที่ต้องใช้เพื่อสร้างบริเวณหนาแน่น

มีจุดสามประเภท:
- **Core point**: มีจุดอย่างน้อย min_samples จุดอยู่ในระยะ eps
- **Border point**: อยู่ในระยะ eps ของ core point แต่ตัวมันเองไม่ใช่ core point
- **Noise point**: ไม่ใช่ทั้ง core และ border จุดเหล่านี้คือ outlier

DBSCAN เชื่อม core point ที่อยู่ในระยะ eps ของกันและกันให้อยู่ในคลัสเตอร์เดียวกัน border point จะเข้าร่วมคลัสเตอร์ของ core point ที่อยู่ใกล้ ส่วน noise point จะไม่อยู่ในคลัสเตอร์ใดเลย

จุดแข็ง: หาคลัสเตอร์ที่มีรูปร่างใดก็ได้ กำหนดจำนวนคลัสเตอร์เองโดยอัตโนมัติ และระบุ outlier ได้ จุดอ่อน: ทำงานได้ไม่ดีกับคลัสเตอร์ที่มีความหนาแน่นไม่เท่ากัน

### การจัดกลุ่มแบบ Hierarchical

สร้างต้นไม้ (dendrogram) ของคลัสเตอร์ที่ซ้อนกันเป็นลำดับชั้น

Agglomerative (จากล่างขึ้นบน):
1. เริ่มโดยให้แต่ละจุดเป็นคลัสเตอร์ของตัวเอง
2. รวมสองคลัสเตอร์ที่ใกล้กันที่สุดเข้าด้วยกัน
3. ทำซ้ำจนเหลือคลัสเตอร์เดียว
4. ตัด dendrogram ที่ระดับที่ต้องการเพื่อให้ได้ K คลัสเตอร์

ระยะห่างระหว่างคลัสเตอร์วัดได้หลายแบบ:
- **Single linkage**: ระยะห่างต่ำสุดระหว่างจุดคู่ใดคู่หนึ่งในสองคลัสเตอร์
- **Complete linkage**: ระยะห่างสูงสุดระหว่างจุดคู่ใดคู่หนึ่ง
- **Average linkage**: ระยะห่างเฉลี่ยของทุกคู่จุด
- **Ward's method**: การรวมที่ทำให้ความแปรปรวนรวมภายในคลัสเตอร์เพิ่มขึ้นน้อยที่สุด

### Gaussian Mixture Models (GMM)

K-Means ให้การกำหนดกลุ่มแบบ hard คือแต่ละจุดอยู่ในคลัสเตอร์เดียวเท่านั้น ส่วน GMM ให้การกำหนดกลุ่มแบบ soft คือแต่ละจุดมีความน่าจะเป็นที่จะอยู่ในแต่ละคลัสเตอร์

GMM สมมติว่าข้อมูลถูกสร้างขึ้นจากการผสมกันของการแจกแจงแบบ Gaussian K ตัว ซึ่งแต่ละตัวมี mean และ covariance ของตัวเอง อัลกอริทึม Expectation-Maximization (EM) จะสลับไปมาระหว่าง:

- **E-step**: คำนวณความน่าจะเป็นที่แต่ละจุดจะอยู่ในแต่ละ Gaussian
- **M-step**: อัปเดต mean, covariance และ mixing weight ของแต่ละ Gaussian เพื่อทำให้ likelihood ของข้อมูลสูงสุด

GMM สามารถจำลองคลัสเตอร์รูปวงรี (ไม่ใช่แค่ทรงกลมอย่าง K-Means) และจัดการคลัสเตอร์ที่ทับซ้อนกันได้โดยธรรมชาติ

### เมื่อไหร่ควรใช้อันไหน

| วิธี | เหมาะกับ | หลีกเลี่ยงเมื่อ |
|------|----------|------------|
| K-Means | ชุดข้อมูลขนาดใหญ่ คลัสเตอร์ทรงกลม รู้ค่า K | รูปร่างไม่สม่ำเสมอ มี outlier |
| DBSCAN | ไม่รู้ค่า K รูปร่างใดก็ได้ ตรวจจับ outlier | ความหนาแน่นไม่เท่ากัน มิติสูงมาก |
| Hierarchical | ชุดข้อมูลขนาดเล็ก ต้องการ dendrogram ไม่รู้ค่า K | ชุดข้อมูลขนาดใหญ่ (หน่วยความจำ $O(n^2)$) |
| GMM | คลัสเตอร์ที่ทับซ้อนกัน ต้องการการกำหนดกลุ่มแบบ soft | ชุดข้อมูลขนาดใหญ่มาก มิติมากเกินไป |

### การตรวจจับความผิดปกติด้วยการจัดกลุ่ม

Clustering รองรับการตรวจจับความผิดปกติได้ตามธรรมชาติ:
- **K-Means**: จุดที่อยู่ไกลจาก centroid ทุกตัวคือความผิดปกติ
- **DBSCAN**: noise point คือความผิดปกติตามนิยาม
- **GMM**: จุดที่มีความน่าจะเป็นต่ำภายใต้ Gaussian ทุกตัวคือความผิดปกติ

```figure
kmeans-step
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: K-Means ตั้งแต่ศูนย์

```python
import math
import random


def euclidean_distance(a, b):
    return math.sqrt(sum((ai - bi) ** 2 for ai, bi in zip(a, b)))


def kmeans(data, k, max_iterations=100, seed=42):
    random.seed(seed)
    n_features = len(data[0])

    centroids = random.sample(data, k)

    for iteration in range(max_iterations):
        clusters = [[] for _ in range(k)]
        assignments = []

        for point in data:
            distances = [euclidean_distance(point, c) for c in centroids]
            nearest = distances.index(min(distances))
            clusters[nearest].append(point)
            assignments.append(nearest)

        new_centroids = []
        for cluster in clusters:
            if len(cluster) == 0:
                new_centroids.append(random.choice(data))
                continue
            centroid = [
                sum(point[j] for point in cluster) / len(cluster)
                for j in range(n_features)
            ]
            new_centroids.append(centroid)

        if all(
            euclidean_distance(old, new) < 1e-6
            for old, new in zip(centroids, new_centroids)
        ):
            print(f"  Converged at iteration {iteration + 1}")
            break

        centroids = new_centroids

    return assignments, centroids
```

### ขั้นที่ 2: Elbow method และ silhouette score

```python
def compute_inertia(data, assignments, centroids):
    total = 0.0
    for point, cluster_id in zip(data, assignments):
        total += euclidean_distance(point, centroids[cluster_id]) ** 2
    return total


def silhouette_score(data, assignments):
    n = len(data)
    if n < 2:
        return 0.0

    clusters = {}
    for i, c in enumerate(assignments):
        clusters.setdefault(c, []).append(i)

    if len(clusters) < 2:
        return 0.0

    scores = []
    for i in range(n):
        own_cluster = assignments[i]
        own_members = [j for j in clusters[own_cluster] if j != i]

        if len(own_members) == 0:
            scores.append(0.0)
            continue

        a = sum(euclidean_distance(data[i], data[j]) for j in own_members) / len(own_members)

        b = float("inf")
        for cluster_id, members in clusters.items():
            if cluster_id == own_cluster:
                continue
            avg_dist = sum(euclidean_distance(data[i], data[j]) for j in members) / len(members)
            b = min(b, avg_dist)

        if max(a, b) == 0:
            scores.append(0.0)
        else:
            scores.append((b - a) / max(a, b))

    return sum(scores) / len(scores)


def find_best_k(data, max_k=10):
    print("Elbow method:")
    inertias = []
    for k in range(1, max_k + 1):
        assignments, centroids = kmeans(data, k)
        inertia = compute_inertia(data, assignments, centroids)
        inertias.append(inertia)
        print(f"  K={k}: inertia={inertia:.2f}")

    print("\nSilhouette scores:")
    for k in range(2, max_k + 1):
        assignments, centroids = kmeans(data, k)
        score = silhouette_score(data, assignments)
        print(f"  K={k}: silhouette={score:.4f}")

    return inertias
```

### ขั้นที่ 3: DBSCAN ตั้งแต่ศูนย์

```python
def dbscan(data, eps, min_samples):
    n = len(data)
    labels = [-1] * n
    cluster_id = 0

    def region_query(point_idx):
        neighbors = []
        for i in range(n):
            if euclidean_distance(data[point_idx], data[i]) <= eps:
                neighbors.append(i)
        return neighbors

    visited = [False] * n

    for i in range(n):
        if visited[i]:
            continue
        visited[i] = True

        neighbors = region_query(i)

        if len(neighbors) < min_samples:
            labels[i] = -1
            continue

        labels[i] = cluster_id
        seed_set = list(neighbors)
        seed_set.remove(i)

        j = 0
        while j < len(seed_set):
            q = seed_set[j]

            if not visited[q]:
                visited[q] = True
                q_neighbors = region_query(q)
                if len(q_neighbors) >= min_samples:
                    for nb in q_neighbors:
                        if nb not in seed_set:
                            seed_set.append(nb)

            if labels[q] == -1:
                labels[q] = cluster_id

            j += 1

        cluster_id += 1

    return labels
```

### ขั้นที่ 4: Gaussian Mixture Model (อัลกอริทึม EM)

```python
def gmm(data, k, max_iterations=100, seed=42):
    random.seed(seed)
    n = len(data)
    d = len(data[0])

    indices = random.sample(range(n), k)
    means = [list(data[i]) for i in indices]
    variances = [1.0] * k
    weights = [1.0 / k] * k

    def gaussian_pdf(x, mean, variance):
        d = len(x)
        coeff = 1.0 / ((2 * math.pi * variance) ** (d / 2))
        exponent = -sum((xi - mi) ** 2 for xi, mi in zip(x, mean)) / (2 * variance)
        return coeff * math.exp(max(exponent, -500))

    for iteration in range(max_iterations):
        responsibilities = []
        for i in range(n):
            probs = []
            for j in range(k):
                probs.append(weights[j] * gaussian_pdf(data[i], means[j], variances[j]))
            total = sum(probs)
            if total == 0:
                total = 1e-300
            responsibilities.append([p / total for p in probs])

        old_means = [list(m) for m in means]

        for j in range(k):
            r_sum = sum(responsibilities[i][j] for i in range(n))
            if r_sum < 1e-10:
                continue

            weights[j] = r_sum / n

            for dim in range(d):
                means[j][dim] = sum(
                    responsibilities[i][j] * data[i][dim] for i in range(n)
                ) / r_sum

            variances[j] = sum(
                responsibilities[i][j]
                * sum((data[i][dim] - means[j][dim]) ** 2 for dim in range(d))
                for i in range(n)
            ) / (r_sum * d)
            variances[j] = max(variances[j], 1e-6)

        shift = sum(
            euclidean_distance(old_means[j], means[j]) for j in range(k)
        )
        if shift < 1e-6:
            print(f"  GMM converged at iteration {iteration + 1}")
            break

    assignments = []
    for i in range(n):
        assignments.append(responsibilities[i].index(max(responsibilities[i])))

    return assignments, means, weights, responsibilities
```

### ขั้นที่ 5: สร้างข้อมูลทดสอบและรันทุกอย่าง

```python
def make_blobs(centers, n_per_cluster=50, spread=0.5, seed=42):
    random.seed(seed)
    data = []
    true_labels = []
    for label, (cx, cy) in enumerate(centers):
        for _ in range(n_per_cluster):
            x = cx + random.gauss(0, spread)
            y = cy + random.gauss(0, spread)
            data.append([x, y])
            true_labels.append(label)
    return data, true_labels


def make_moons(n_samples=200, noise=0.1, seed=42):
    random.seed(seed)
    data = []
    labels = []
    n_half = n_samples // 2
    for i in range(n_half):
        angle = math.pi * i / n_half
        x = math.cos(angle) + random.gauss(0, noise)
        y = math.sin(angle) + random.gauss(0, noise)
        data.append([x, y])
        labels.append(0)
    for i in range(n_half):
        angle = math.pi * i / n_half
        x = 1 - math.cos(angle) + random.gauss(0, noise)
        y = 1 - math.sin(angle) - 0.5 + random.gauss(0, noise)
        data.append([x, y])
        labels.append(1)
    return data, labels


if __name__ == "__main__":
    centers = [[2, 2], [8, 3], [5, 8]]
    data, true_labels = make_blobs(centers, n_per_cluster=50, spread=0.8)

    print("=== K-Means on 3 blobs ===")
    assignments, centroids = kmeans(data, k=3)
    print(f"  Centroids: {[[round(c, 2) for c in cent] for cent in centroids]}")
    sil = silhouette_score(data, assignments)
    print(f"  Silhouette score: {sil:.4f}")

    print("\n=== Elbow Method ===")
    find_best_k(data, max_k=6)

    print("\n=== DBSCAN on 3 blobs ===")
    db_labels = dbscan(data, eps=1.5, min_samples=5)
    n_clusters = len(set(db_labels) - {-1})
    n_noise = db_labels.count(-1)
    print(f"  Found {n_clusters} clusters, {n_noise} noise points")

    print("\n=== GMM on 3 blobs ===")
    gmm_assignments, gmm_means, gmm_weights, _ = gmm(data, k=3)
    print(f"  Means: {[[round(m, 2) for m in mean] for mean in gmm_means]}")
    print(f"  Weights: {[round(w, 3) for w in gmm_weights]}")
    gmm_sil = silhouette_score(data, gmm_assignments)
    print(f"  Silhouette score: {gmm_sil:.4f}")

    print("\n=== DBSCAN on moons (non-spherical clusters) ===")
    moon_data, moon_labels = make_moons(n_samples=200, noise=0.1)
    moon_db = dbscan(moon_data, eps=0.3, min_samples=5)
    n_moon_clusters = len(set(moon_db) - {-1})
    n_moon_noise = moon_db.count(-1)
    print(f"  Found {n_moon_clusters} clusters, {n_moon_noise} noise points")

    print("\n=== K-Means on moons (will fail to separate) ===")
    moon_km, moon_centroids = kmeans(moon_data, k=2)
    moon_sil = silhouette_score(moon_data, moon_km)
    print(f"  Silhouette score: {moon_sil:.4f}")
    print("  K-Means splits moons poorly because they are not spherical")

    print("\n=== Anomaly detection with DBSCAN ===")
    anomaly_data = list(data)
    anomaly_data.append([20.0, 20.0])
    anomaly_data.append([-5.0, -5.0])
    anomaly_data.append([15.0, 0.0])
    anomaly_labels = dbscan(anomaly_data, eps=1.5, min_samples=5)
    anomalies = [
        anomaly_data[i]
        for i in range(len(anomaly_labels))
        if anomaly_labels[i] == -1
    ]
    print(f"  Detected {len(anomalies)} anomalies")
    for a in anomalies[-3:]:
        print(f"    Point {[round(v, 2) for v in a]}")
```

## นำไปใช้งาน (Use It)

เมื่อใช้ scikit-learn อัลกอริทึมเหล่านี้เรียกได้ด้วยบรรทัดเดียว:

```python
from sklearn.cluster import KMeans, DBSCAN, AgglomerativeClustering
from sklearn.mixture import GaussianMixture
from sklearn.metrics import silhouette_score as sklearn_silhouette

km = KMeans(n_clusters=3, random_state=42).fit(data)
db = DBSCAN(eps=1.5, min_samples=5).fit(data)
agg = AgglomerativeClustering(n_clusters=3).fit(data)
gmm_model = GaussianMixture(n_components=3, random_state=42).fit(data)
```

เวอร์ชันตั้งแต่ศูนย์ช่วยให้คุณเห็นว่าไลบรารีเหล่านี้คำนวณอะไรอยู่เบื้องหลังอย่างชัดเจน K-Means วนซ้ำระหว่างการกำหนดกลุ่มและการคำนวณ centroid ใหม่ DBSCAN ขยายคลัสเตอร์จากจุดเริ่มต้นที่หนาแน่น GMM สลับไปมาระหว่าง expectation และ maximization ส่วนเวอร์ชันของไลบรารีเพิ่มความเสถียรเชิงตัวเลข การ initialize ที่ฉลาดขึ้น (K-Means++) และการเร่งความเร็วด้วย GPU แต่ตรรกะหลักยังเหมือนเดิม

## ส่งมอบ (Ship It)

บทเรียนนี้ได้โค้ด K-Means, DBSCAN และ GMM ที่ทำงานได้จริงซึ่งเขียนตั้งแต่ศูนย์ โค้ดการจัดกลุ่มนี้นำไปใช้เป็นฐานสำหรับวิธี unsupervised ขั้นสูงขึ้นได้

## แบบฝึกหัด (Exercises)

1. สร้าง K-Means++ initialization: แทนที่จะสุ่ม centroid ให้เลือกจุดแรกแบบสุ่ม และเลือก centroid ถัดไปแต่ละตัวด้วยความน่าจะเป็นที่แปรผันตรงกับระยะทางกำลังสองจาก centroid ที่มีอยู่ซึ่งใกล้ที่สุด เปรียบเทียบความเร็วในการ convergence กับการ initialize แบบสุ่ม
2. เพิ่ม hierarchical agglomerative clustering เข้าไปในโค้ด เขียน Ward's linkage และสร้าง dendrogram (เป็น nested list ของการรวม) ตัดที่ระดับต่าง ๆ แล้วเปรียบเทียบกับผลของ K-Means
3. สร้าง anomaly detection pipeline แบบง่าย: รัน DBSCAN และ GMM บนข้อมูลชุดเดียวกัน แล้วระบุจุดที่ทั้งสองวิธีเห็นตรงกันว่าเป็น outlier (noise ใน DBSCAN และความน่าจะเป็นต่ำใน GMM) วัดส่วนที่ซ้อนทับกัน และอภิปรายว่าเมื่อไหร่วิธีทั้งสองจะให้ผลต่างกัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|----------------|----------------------|
| Clustering | "การจัดกลุ่มสิ่งที่คล้ายกัน" | การแบ่งข้อมูลเป็นชุดย่อย ๆ ซึ่งความคล้ายกันภายในกลุ่มมากกว่าความคล้ายกันระหว่างกลุ่ม วัดด้วย distance metric ที่กำหนดไว้เฉพาะ |
| Centroid | "จุดศูนย์กลางของคลัสเตอร์" | ค่าเฉลี่ยของทุกจุดที่ถูกกำหนดให้อยู่ในคลัสเตอร์นั้น K-Means ใช้เป็นตัวแทนของคลัสเตอร์ |
| Inertia | "คลัสเตอร์แน่นแค่ไหน" | ผลรวมของระยะทางกำลังสองจากแต่ละจุดไปยัง centroid ที่ถูกกำหนดให้ ยิ่งค่าต่ำยิ่งแน่น |
| Silhouette score | "คลัสเตอร์แยกออกจากกันดีแค่ไหน" | สำหรับแต่ละจุด $(b - a) / \max(a, b)$ โดย $a$ คือระยะห่างเฉลี่ยภายในคลัสเตอร์ และ $b$ คือระยะห่างเฉลี่ยไปยังคลัสเตอร์ที่ใกล้ที่สุด |
| Core point | "จุดที่อยู่ในบริเวณหนาแน่น" | จุดที่มีเพื่อนบ้านอย่างน้อย min_samples จุดในระยะ eps ใน DBSCAN |
| EM algorithm | "K-Means แบบ soft" | Expectation-Maximization: คำนวณความน่าจะเป็นของการเป็นสมาชิก (E-step) และอัปเดตพารามิเตอร์การแจกแจง (M-step) ไปเรื่อย ๆ ซ้ำกัน |
| Dendrogram | "ต้นไม้ของคลัสเตอร์" | แผนภาพต้นไม้ที่แสดงลำดับและระยะที่คลัสเตอร์ถูกรวมเข้าด้วยกันใน hierarchical clustering |
| Anomaly | "outlier" | จุดข้อมูลที่ไม่สอดคล้องกับรูปแบบที่คาดไว้ ระบุได้จาก noise ใน DBSCAN หรือความน่าจะเป็นต่ำใน GMM |
## อ่านเพิ่มเติม (Further Reading)

- [Stanford CS229 - Unsupervised Learning](https://cs229.stanford.edu/notes2022fall/main_notes.pdf) - บันทึกการบรรยายของ Andrew Ng เกี่ยวกับ clustering และ EM
- [scikit-learn Clustering Guide](https://scikit-learn.org/stable/modules/clustering.html) - การเปรียบเทียบอัลกอริทึม clustering ทั้งหมดในทางปฏิบัติ พร้อมตัวอย่างแบบภาพประกอบ
- [DBSCAN original paper (Ester et al., 1996)](https://www.aaai.org/Papers/KDD/1996/KDD96-037.pdf) - เปเปอร์ต้นฉบับที่แนะนำ density-based clustering
