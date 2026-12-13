# ทฤษฎีกราฟสำหรับ Machine Learning (Graph Theory for Machine Learning)

> กราฟคือโครงสร้างข้อมูลของความสัมพันธ์ ถ้าข้อมูลของคุณมีการเชื่อมโยงกัน คุณต้องใช้ทฤษฎีกราฟ

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lessons 01-03 (linear algebra, matrices)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้างคลาสกราฟที่มีการแทนด้วย adjacency matrix/list และเขียน BFS กับ DFS traversal
- คำนวณ graph Laplacian และใช้ค่าไอเกนของมันเพื่อตรวจจับ connected components และจัดกลุ่มโหนด
- เขียน message passing แบบ GNN หนึ่งรอบในรูปการคูณ normalized adjacency matrix
- ใช้ spectral clustering เพื่อแบ่งกราฟโดยใช้ Fiedler vector

## ปัญหา (The Problem)

โซเชียลเน็ตเวิร์ก โมเลกุล knowledge base เครือข่ายการอ้างอิง แผนที่ถนน ทั้งหมดนี้คือกราฟ ML แบบดั้งเดิมมองข้อมูลเป็นตารางแบน แต่ละแถวเป็นอิสระต่อกัน แต่ละ feature คือคอลัมน์ แต่เมื่อโครงสร้างของการเชื่อมโยงมีความสำคัญ ตารางก็ใช้ไม่ได้

ลองนึกถึงโซเชียลเน็ตเวิร์ก คุณอยากทำนายว่าผู้ใช้จะซื้อสินค้าอะไร ประวัติการซื้อของเขามีความสำคัญ แต่ประวัติการซื้อของเพื่อนๆ มีความสำคัญมากกว่า การเชื่อมโยงเป็นตัวพาสัญญาณ

หรือลองนึกถึงโมเลกุล คุณอยากทำนายว่ามันจะจับกับโปรตีนหรือไม่ อะตอมมีความสำคัญ แต่สิ่งที่สำคัญจริงๆ คือวิธีที่อะตอมเชื่อมพันธะกันเอง โครงสร้างคือข้อมูล

Graph Neural Networks (GNNs) เป็นพื้นที่ที่โตเร็วที่สุดใน deep learning ใช้ในการค้นพบยา social recommendation การตรวจจับ fraud และการให้เหตุผลบน knowledge graph ทุก GNN สร้างอยู่บนรากฐานเดียวกัน ซึ่งก็คือทฤษฎีกราฟพื้นฐาน

คุณต้องการสี่สิ่ง:
1. วิธีแทนกราฟเป็นเมทริกซ์ (เพื่อให้คูณได้)
2. อัลกอริทึม traversal สำหรับสำรวจโครงสร้างกราฟ
3. Laplacian เมทริกซ์ที่สำคัญที่สุดในทฤษฎีกราฟเชิง spectral
4. Message passing การดำเนินการที่ทำให้ GNN ทำงานได้

## แนวคิด (The Concept)

### Graphs: Nodes and Edges

กราฟ $G = (V, E)$ ประกอบด้วย vertices (nodes) $V$ และ edges $E$ แต่ละ edge เชื่อมโหนดสองโหนดเข้าด้วยกัน

**Directed vs undirected** ในกราฟ undirected edge $(u, v)$ หมายความว่า $u$ เชื่อมกับ $v$ และ $v$ เชื่อมกับ $u$ ในกราฟ directed (digraph) edge $(u, v)$ หมายความว่า $u$ ชี้ไปยัง $v$ แต่ไม่จำเป็นว่าจะชี้กลับกัน

**Weighted vs unweighted** ในกราฟ unweighted edge จะมีอยู่หรือไม่มีอยู่ก็ได้ ในกราฟ weighted แต่ละ edge มีค่าน้ำหนักเป็นตัวเลข เช่น ระยะทาง ต้นทุน หรือความแข็งแรงของการเชื่อมโยง

| ประเภทกราฟ | ตัวอย่าง |
|-----------|---------|
| Undirected, unweighted | เครือข่ายการเป็นเพื่อนบน Facebook |
| Directed, unweighted | เครือข่ายการติดตามบน Twitter |
| Undirected, weighted | แผนที่ถนน (ระยะทาง) |
| Directed, weighted | ลิงก์ของหน้าเว็บ (คะแนน PageRank) |

### The Adjacency Matrix

adjacency matrix $A$ คือการแทนหลักของกราฟ สำหรับกราฟที่มี $n$ โหนด:

```math
A[i][j] = \begin{cases} 1 & \text{if there is an edge from node } i \text{ to node } j \\ 0 & \text{otherwise} \end{cases}
```

สำหรับกราฟ undirected $A$ จะเป็น symmetric: $A[i][j] = A[j][i]$ สำหรับกราฟ weighted $A[i][j]$ = น้ำหนักของ edge $(i, j)$

**ตัวอย่าง -- สามเหลี่ยม:**

```
Nodes: 0, 1, 2
Edges: (0,1), (1,2), (0,2)

A = [[0, 1, 1],
     [1, 0, 1],
     [1, 1, 0]]
```

adjacency matrix คือ input ของทุก GNN การดำเนินการทางเมทริกซ์บน $A$ สอดคล้องกับการดำเนินการบนกราฟ

### Degree

degree ของโหนดคือจำนวน edge ที่เชื่อมต่อกับโหนดนั้น สำหรับกราฟ directed จะมี in-degree (edge ที่เข้ามา) และ out-degree (edge ที่ออกไป)

degree matrix $D$ เป็น diagonal:

```math
\begin{aligned}
D[i][i] &= \text{degree of node } i \\
D[i][j] &= 0 \quad \text{for } i \ne j
\end{aligned}
```

สำหรับตัวอย่างสามเหลี่ยม $D = \mathop{\mathrm{diag}}(2, 2, 2)$ เพราะทุกโหนดเชื่อมกับอีกสองโหนด

Degree บอกถึงความสำคัญของโหนด degree สูง = hub node การกระจายของ degree ในเครือข่ายเผยให้เห็นโครงสร้างของมัน โซเชียลเน็ตเวิร์กมักเป็นไปตาม power law (มี hub น้อย มี leaf node จำนวนมาก) random graph มี degree ที่กระจายแบบ Poisson

### BFS and DFS

อัลกอริทึม traversal กราฟพื้นฐานสองอย่าง คุณต้องรู้ทั้งคู่

**Breadth-First Search (BFS):** สำรวจเพื่อนบ้านทั้งหมดก่อน แล้วค่อยไปยังเพื่อนบ้านของเพื่อนบ้าน ใช้ queue (FIFO)

```
BFS from node 0:
  Visit 0
  Queue: [1, 2]        (neighbors of 0)
  Visit 1
  Queue: [2, 3]        (add neighbors of 1)
  Visit 2
  Queue: [3]           (neighbors of 2 already visited)
  Visit 3
  Queue: []            (done)
```

BFS หา shortest path ในกราฟ unweighted ระยะทางจากจุดเริ่มต้นไปยังโหนดใดๆ เท่ากับระดับ BFS ที่โหนดนั้นถูกค้นพบเป็นครั้งแรก นี่คือเหตุผลที่ BFS ถูกใช้สำหรับระยะทางแบบ hop count ในโซเชียลเน็ตเวิร์ก

**Depth-First Search (DFS):** ไปให้ลึกที่สุดเท่าที่จะทำได้ก่อนย้อนกลับ ใช้ stack (LIFO) หรือ recursion

```
DFS from node 0:
  Visit 0
  Stack: [1, 2]        (neighbors of 0)
  Visit 2               (pop from stack)
  Stack: [1, 3]         (add neighbors of 2)
  Visit 3               (pop from stack)
  Stack: [1]
  Visit 1               (pop from stack)
  Stack: []             (done)
```

DFS มีประโยชน์สำหรับ:
- หา connected components (รัน DFS จากโหนดที่ยังไม่ได้เยี่ยม)
- ตรวจจับ cycle (back edge ใน DFS tree)
- Topological sorting (ลำดับ finish ของ DFS แบบย้อนกลับ)

| อัลกอริทึม | โครงสร้างข้อมูล | ค้นหา | กรณีการใช้งาน |
|-----------|---------------|-------|----------|
| BFS | Queue | Shortest path | ระยะห่างในโซเชียลเน็ตเวิร์ก การท่องไปใน knowledge graph |
| DFS | Stack | Components, cycles | Connectivity, topological sort |

### The Graph Laplacian

$L = D - A$ เมทริกซ์ที่สำคัญที่สุดในทฤษฎีกราฟเชิง spectral

สำหรับสามเหลี่ยม:

```math
D = \begin{bmatrix} 2 & 0 & 0 \\ 0 & 2 & 0 \\ 0 & 0 & 2 \end{bmatrix} \qquad A = \begin{bmatrix} 0 & 1 & 1 \\ 1 & 0 & 1 \\ 1 & 1 & 0 \end{bmatrix} \qquad L = \begin{bmatrix} 2 & -1 & -1 \\ -1 & 2 & -1 \\ -1 & -1 & 2 \end{bmatrix}
```

Laplacian มีคุณสมบัติที่น่าทึ่งหลายอย่าง:

1. **$L$ เป็น positive semi-definite** ค่าไอเกนทั้งหมดเป็น $\ge 0$

2. **จำนวนค่าไอเกนที่เป็นศูนย์เท่ากับจำนวน connected components** กราฟที่เชื่อมต่อกันจะมีค่าไอเกนเป็นศูนย์ตัวเดียวพอดี กราฟที่มีสามส่วนประกอบที่ไม่เชื่อมกันจะมีค่าไอเกนเป็นศูนย์สามตัว

3. **ค่าไอเกนที่ไม่เป็นศูนย์ที่น้อยที่สุด (Fiedler value) วัดความเชื่อมต่อ** Fiedler value ที่มากหมายความว่ากราฟเชื่อมต่อกันดี Fiedler value ที่น้อยหมายความว่ากราฟมีจุดอ่อน คือจุดคอขวด

4. **ค่าไอเกนเวกเตอร์ของ Fiedler value (Fiedler vector) เผยให้เห็นการแบ่งที่ดีที่สุด** โหนดที่มีค่าเป็นบวกไปอยู่กลุ่มหนึ่ง โหนดที่มีค่าเป็นลบไปอยู่อีกกลุ่มหนึ่ง นี่คือ spectral clustering

```mermaid
graph TD
    subgraph "Graph to Matrices"
        G["Graph G"] --> A["Adjacency Matrix A"]
        G --> D["Degree Matrix D"]
        A --> L["Laplacian L = D - A"]
        D --> L
    end
    subgraph "Spectral Analysis"
        L --> E["Eigenvalues of L"]
        L --> V["Eigenvectors of L"]
        E --> C["Connected components (zeros)"]
        E --> F["Connectivity (Fiedler value)"]
        V --> S["Spectral clustering"]
    end
```

### Spectral Properties

ค่าไอเกนของ adjacency matrix และ Laplacian เผยให้เห็นคุณสมบัติเชิงโครงสร้างโดยไม่ต้องทำ traversal

**Spectral clustering** ทำงานดังนี้:
1. คำนวณ Laplacian $L$
2. หาค่าไอเกนเวกเตอร์ $k$ ตัวที่เล็กที่สุดของ $L$ (ข้ามตัวแรกไป ซึ่งเป็น all-ones สำหรับกราฟที่เชื่อมต่อกัน)
3. ใช้ค่าไอเกนเวกเตอร์เหล่านั้นเป็นพิกัดใหม่ของแต่ละโหนด
4. รันการ $k$-means บนพิกัดเหล่านั้น

ทำไมวิธีนี้ถึงได้ผล? ค่าไอเกนเวกเตอร์ของ $L$ เข้ารหัสฟังก์ชันที่ "เรียบ" ที่สุดบนกราฟ โหนดที่เชื่อมต่อกันดีจะได้ค่าไอเกนเวกเตอร์ที่ใกล้เคียงกัน โหนดที่ถูกแยกด้วยคอขวดจะได้ค่าที่ต่างกัน ค่าไอเกนเวกเตอร์จึงแยกคลัสเตอร์ออกจากกันโดยธรรมชาติ

**การเชื่อมโยงกับ random walk** normalized Laplacian เกี่ยวข้องกับ random walk บนกราฟ การกระจายแบบ stationary ของ random walk เป็นสัดส่วนกับ degree ของโหนด mixing time (walk ลู่เข้าเร็วแค่ไหน) ขึ้นอยู่กับ spectral gap

### Message Passing

การดำเนินการหลักของ Graph Neural Networks แต่ละโหนดรวบรวม message จากเพื่อนบ้าน ทำ aggregate แล้วอัปเดตสถานะของตัวเอง

```math
h_v^{(k+1)} = \text{UPDATE}\left(h_v^{(k)}, \text{AGGREGATE}\left(\{h_u^{(k)} : u \in \text{neighbors}(v)\}\right)\right)
```

ในรูปแบบที่ง่ายที่สุด AGGREGATE = mean และ UPDATE = linear transform + activation:

```math
h_v^{(k+1)} = \sigma\left(W \cdot \text{mean}\left(\{h_u^{(k)} : u \in \text{neighbors}(v)\}\right)\right)
```

นี่คือการคูณเมทริกซ์ที่ปลอมตัวอยู่ ถ้า $H$ คือเมทริกซ์ของ feature ทั้งหมดของโหนด และ $A$ คือ adjacency matrix:

```math
H^{(k+1)} = \sigma\left(A_{\text{norm}} H^{(k)} W\right)
```

โดยที่ $A_{\text{norm}}$ คือ normalized adjacency matrix (แต่ละแถวรวมกันได้ 1)

message passing หนึ่งรอบทำให้แต่ละโหนด "มองเห็น" เพื่อนบ้านโดยตรง สองรอบทำให้มองเห็นเพื่อนบ้านของเพื่อนบ้าน $K$ รอบให้แต่ละโหนดได้ข้อมูลจาก neighborhood ระยะ $K$ hop

```mermaid
graph LR
    subgraph "Round 0"
        A0["Node A: [1,0]"]
        B0["Node B: [0,1]"]
        C0["Node C: [1,1]"]
    end
    subgraph "Round 1 (aggregate neighbors)"
        A1["Node A: avg(B,C) = [0.5, 1.0]"]
        B1["Node B: avg(A,C) = [1.0, 0.5]"]
        C1["Node C: avg(A,B) = [0.5, 0.5]"]
    end
    A0 --> A1
    B0 --> A1
    C0 --> A1
    A0 --> B1
    C0 --> B1
    A0 --> C1
    B0 --> C1
```

### Concepts and ML Applications

| แนวคิด | การใช้งานใน ML |
|---------|---------------|
| Adjacency matrix | input ของ GNN |
| Graph Laplacian | Spectral clustering, community detection |
| BFS/DFS | การท่องไปใน knowledge graph, การหาเส้นทาง |
| Degree distribution | ความสำคัญของโหนด, feature engineering |
| Message passing | GNN layers (GCN, GAT, GraphSAGE) |
| Eigenvalues of L | Community detection, graph partitioning |
| Spectral clustering | Unsupervised node grouping |
| PageRank | ความสำคัญของโหนด, web search |

```figure
graph-degree-distribution
```

## ลงมือสร้าง (Build It)

### Step 1: Graph class from scratch

```python
class Graph:
    def __init__(self, n_nodes, directed=False):
        self.n = n_nodes
        self.directed = directed
        self.adj = {i: {} for i in range(n_nodes)}

    def add_edge(self, u, v, weight=1.0):
        self.adj[u][v] = weight
        if not self.directed:
            self.adj[v][u] = weight

    def neighbors(self, node):
        return list(self.adj[node].keys())

    def degree(self, node):
        return len(self.adj[node])

    def weighted_degree(self, node):
        return sum(self.adj[node].values())

    def adjacency_matrix(self):
        import numpy as np
        A = np.zeros((self.n, self.n))
        for u in range(self.n):
            for v, w in self.adj[u].items():
                A[u][v] = w
        return A

    def degree_matrix(self):
        import numpy as np
        D = np.zeros((self.n, self.n))
        for i in range(self.n):
            D[i][i] = self.weighted_degree(i)
        return D

    def laplacian(self):
        return self.degree_matrix() - self.adjacency_matrix()
```

adjacency list (`self.adj`) เก็บ neighbor ได้อย่างมีประสิทธิภาพ การแปลงเป็น adjacency matrix ใช้ numpy เพราะการดำเนินการ spectral ทั้งหมดต้องใช้มัน

### Step 2: BFS and DFS

```python
from collections import deque

def bfs(graph, start):
    visited = set()
    order = []
    distances = {}
    queue = deque([(start, 0)])
    visited.add(start)
    while queue:
        node, dist = queue.popleft()
        order.append(node)
        distances[node] = dist
        for neighbor in graph.neighbors(node):
            if neighbor not in visited:
                visited.add(neighbor)
                queue.append((neighbor, dist + 1))
    return order, distances


def dfs(graph, start):
    visited = set()
    order = []
    stack = [start]
    while stack:
        node = stack.pop()
        if node in visited:
            continue
        visited.add(node)
        order.append(node)
        for neighbor in reversed(graph.neighbors(node)):
            if neighbor not in visited:
                stack.append(neighbor)
    return order
```

BFS ใช้ deque (double-ended queue) เพื่อให้ $O(1)$ popleft ทำได้รวดเร็ว DFS ใช้ list เป็น stack ทั้งสองเยี่ยมทุกโหนดเพียงครั้งเดียว ใช้เวลา $O(V + E)$

### Step 3: Connected components and Laplacian eigenvalues

```python
def connected_components(graph):
    visited = set()
    components = []
    for node in range(graph.n):
        if node not in visited:
            order, _ = bfs(graph, node)
            visited.update(order)
            components.append(order)
    return components


def laplacian_eigenvalues(graph):
    import numpy as np
    L = graph.laplacian()
    eigenvalues = np.linalg.eigvalsh(L)
    return eigenvalues
```

`eigvalsh` ใช้กับ symmetric matrix เท่านั้น ซึ่ง Laplacian ของกราฟ undirected เป็น symmetric เสมอ ฟังก์ชันนี้คืนค่าไอเกนเรียงจากน้อยไปมาก นับจำนวนศูนย์เพื่อหาจำนวน connected components

### Step 4: Spectral clustering

```python
def spectral_clustering(graph, k=2):
    import numpy as np
    L = graph.laplacian()
    eigenvalues, eigenvectors = np.linalg.eigh(L)
    features = eigenvectors[:, 1:k+1]

    labels = np.zeros(graph.n, dtype=int)
    for i in range(graph.n):
        if features[i, 0] >= 0:
            labels[i] = 0
        else:
            labels[i] = 1
    return labels
```

สำหรับ $k=2$ เครื่องหมายของ Fiedler vector แบ่งกราฟเป็นสองคลัสเตอร์ สำหรับ $k>2$ คุณจะรันการ $k$-means บนค่าไอเกนเวกเตอร์ $k$ ตัวแรก (ไม่รวม all-ones eigenvector ที่เป็นตัวเล็กน้อย)

### Step 5: Message passing

```python
def message_passing(graph, features, weight_matrix):
    import numpy as np
    A = graph.adjacency_matrix()
    row_sums = A.sum(axis=1, keepdims=True)
    row_sums[row_sums == 0] = 1
    A_norm = A / row_sums
    aggregated = A_norm @ features
    output = aggregated @ weight_matrix
    return output
```

นี่คือ message passing ของ GNN หนึ่งรอบ ฟีเจอร์ใหม่ของแต่ละโหนดคือค่าเฉลี่ยถ่วงน้ำหนักของฟีเจอร์ของเพื่อนบ้าน แล้วแปลงด้วยเมทริกซ์น้ำหนัก ซ้อนหลายรอบเพื่อส่งข้อมูลไปได้ไกลขึ้น

## นำไปใช้ (Use It)

ด้วย networkx และ numpy การดำเนินการเดียวกันนี้เขียนได้เป็นบรรทัดเดียว:

```python
import networkx as nx
import numpy as np

G = nx.karate_club_graph()

A = nx.adjacency_matrix(G).toarray()
L = nx.laplacian_matrix(G).toarray()

eigenvalues = np.linalg.eigvalsh(L.astype(float))
print(f"Smallest eigenvalues: {eigenvalues[:5]}")
print(f"Connected components: {nx.number_connected_components(G)}")

communities = nx.community.greedy_modularity_communities(G)
print(f"Communities found: {len(communities)}")

pr = nx.pagerank(G)
top_nodes = sorted(pr.items(), key=lambda x: x[1], reverse=True)[:5]
print(f"Top 5 PageRank nodes: {top_nodes}")
```

networkx จัดการกราฟที่มีขนาดใดก็ได้ด้วย backend C ที่ปรับแต่งแล้ว ใช้มันในงาน production ใช้การเขียนตั้งแต่ศูนย์ของคุณเพื่อทำความเข้าใจว่ามันทำอะไรอยู่เบื้องหลัง

### numpy spectral analysis

```python
import numpy as np

A = np.array([
    [0, 1, 1, 0, 0],
    [1, 0, 1, 0, 0],
    [1, 1, 0, 1, 0],
    [0, 0, 1, 0, 1],
    [0, 0, 0, 1, 0]
])

D = np.diag(A.sum(axis=1))
L = D - A

eigenvalues, eigenvectors = np.linalg.eigh(L)
print(f"Eigenvalues: {np.round(eigenvalues, 4)}")
print(f"Fiedler value: {eigenvalues[1]:.4f}")
print(f"Fiedler vector: {np.round(eigenvectors[:, 1], 4)}")

fiedler = eigenvectors[:, 1]
group_a = np.where(fiedler >= 0)[0]
group_b = np.where(fiedler < 0)[0]
print(f"Cluster A: {group_a}")
print(f"Cluster B: {group_b}")
```

Fiedler vector ทำงานหนักที่สุด ค่าบวกอยู่คลัสเตอร์หนึ่ง ค่าลบอยู่อีกคลัสเตอร์ ไม่ต้องใช้การปรับค่าแบบวนซ้ำ แค่ eigendecomposition ครั้งเดียวก็พอ

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์:
- `outputs/skill-graph-analysis.md` -- skill reference สำหรับการวิเคราะห์ข้อมูลที่มีโครงสร้างเป็นกราฟ
## การเชื่อมโยงแนวคิด (Connections)

| แนวคิด | ปรากฏที่ใด |
|---------|------------------|
| Adjacency matrix | อินพุตของ GCN, GAT, GraphSAGE |
| Laplacian | Spectral clustering, ตัวกรอง ChebNet |
| BFS | การไล่ดู knowledge graph และคำถาม shortest path |
| Message passing | ทุก GNN layer, neural message passing |
| Spectral gap | Graph connectivity, mixing time ของ random walk |
| Degree distribution | เครือข่ายแบบ power-law, feature engineering ระดับ node |
| Connected components | Preprocessing, การจัดการกราฟที่ไม่ต่อกัน |
| PageRank | การจัดอันดับความสำคัญของ node, การตั้งค่าเริ่มต้นของ attention |

GNN สมควรได้รับการกล่าวถึงเป็นพิเศษ การดำเนินการ graph convolution ใน GCN (Kipf & Welling, 2017) ใช้ adjacency matrix ที่เพิ่ม self-loop เข้าไป $\hat{A} = A + I$:

```math
H^{(l+1)} = \sigma\left(\hat{D}^{-1/2} \hat{A} \hat{D}^{-1/2} H^{(l)} W^{(l)}\right)
```

โดยที่ $\hat{A} = A + I$ (adjacency บวก self-loop) และ $\hat{D}$ คือ degree matrix ของ $\hat{A}$ self-loop ทำให้แต่ละ node รวมฟีเจอร์ของตัวเองระหว่างการ aggregation นี่คือ message passing ที่ใช้ symmetric normalization $\hat{D}^{-1/2} \hat{A} \hat{D}^{-1/2}$ คือ normalized adjacency matrix Laplacian ปรากฏขึ้นเพราะการ normalization นี้เกี่ยวข้องกับ $L_{\text{sym}} = I - D^{-1/2} A D^{-1/2}$ การเข้าใจ Laplacian จึงหมายถึงการเข้าใจว่าทำไม GCN ถึงใช้งานได้

## แบบฝึกหัด (Exercises)

1. **เขียน PageRank ตั้งแต่ศูนย์** เริ่มจากคะแนนที่เท่ากันทุก node ในแต่ละขั้นให้คำนวณ score(v) = (1-d)/n + d * sum(score(u)/out_degree(u)) สำหรับทุก u ที่ชี้มายัง v ใช้ d=0.85 รันจนกว่าจะลู่เข้า (การเปลี่ยนแปลง < 1e-6) และทดสอบบนกราฟเว็บขนาดเล็ก

2. **หา community ด้วย spectral clustering** สร้างกราฟที่มีสองกลุ่มแยกกันชัดเจน (เช่น clique สองอันเชื่อมกันด้วยเส้นเดียว) รัน spectral clustering แล้วตรวจสอบว่าได้การแบ่งที่ถูกต้องหรือไม่ เมื่อเพิ่ม edge ข้ามกลุ่มมากขึ้นจะเกิดอะไรขึ้น

3. **เขียน Dijkstra's algorithm** สำหรับหา shortest path ในกราฟที่มีน้ำหนัก เปรียบเทียบผลลัพธ์กับ BFS บนกราฟเดียวกันที่น้ำหนักทุก edge เท่ากัน

4. **สร้าง message passing network สองชั้น** ใช้ message passing สองครั้งโดยแต่ละครั้งใช้เมทริกซ์น้ำหนักต่างกัน แสดงให้เห็นว่าหลังจากรอบที่สอง แต่ละ node จะได้รับข้อมูลจาก neighborhood ระยะสองฮอป

5. **วิเคราะห์กราฟในโลกจริง** ใช้กราฟ Karate Club (34 node, 78 edge) คำนวณ degree distribution, ค่าลักษณะเฉพาะของ Laplacian และ spectral clustering เปรียบเทียบผลของ spectral clustering กับการแบ่งกลุ่มจริงที่ทราบอยู่แล้ว

### คำใบ้

**แบบฝึกหัดที่ 1.** ใช้สูตรจากโจทย์ node ที่ไม่มี edge ขาออกต้องแบ่งคะแนนให้ทุก node เท่าๆ กัน ไม่เช่นนั้นผลรวมจะต่ำกว่า 1 ตรวจสอบว่าคะแนนรวมเป็น 1 หลังแต่ละขั้น และเปรียบเทียบผลลัพธ์กับ `pagerank(graph)`

**แบบฝึกหัดที่ 2.** สร้างสอง clique ด้วย `add_edge` เชื่อมด้วย edge เดียว แล้วเรียก `spectral_clustering(graph, k=2)` ตรวจสอบว่าแต่ละ clique ได้ label หนึ่งค่า เมื่อเพิ่ม cross edge ให้พิมพ์ค่า eigenvalue ตัวที่สองที่เล็กที่สุดของ `laplacian()` ซึ่งจะเพิ่มขึ้นเมื่อสองกลุ่มเชื่อมกันมากขึ้น

**แบบฝึกหัดที่ 3.** เก็บ priority queue ด้วย `heapq` และขยาย node ที่มีระยะทางที่รู้แล้วน้อยที่สุดเสมอ ตั้งน้ำหนักทุก edge เป็น 1 แล้วตรวจสอบว่าระยะทางของ Dijkstra แต่ละค่าเท่ากับชั้นของ BFS ของ node นั้นจาก `bfs(graph, start)`

**แบบฝึกหัดที่ 4.** ใช้ identity matrix เป็น `features` เพื่อให้แต่ละคอลัมน์แทน node หนึ่ง แล้วใช้ `message_passing` สองครั้ง จากนั้น entry ที่ไม่เป็นศูนย์ในแถวของ node $v$ จะบอกว่า node ใดบ้างที่เข้าถึง $v$ ได้ ให้เปรียบเทียบเซตนี้กับ node ที่อยู่ในระยะ 2 จาก breadth first search

**แบบฝึกหัดที่ 5.** `networkx.karate_club_graph()` ให้ edge list และ ground truth ที่อยู่ใน node attribute `club` คัดลอก edge ไปยัง `Graph` แล้วตรวจสอบว่ามี 34 node และ 78 edge เปรียบเทียบ label จาก `spectral_clustering` กับค่า `club` และอนุญาตให้ชื่อ label ทั้งสองสลับกันได้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Graph | "Node กับ edge" | โครงสร้างทางคณิตศาสตร์ $G=(V,E)$ ที่เข้ารหัสความสัมพันธ์แบบคู่ |
| Adjacency matrix | "ตารางการเชื่อมต่อ" | เมทริกซ์ $n \times n$ ที่มีค่า $A[i][j] = 1$ เมื่อ node $i$ และ $j$ เชื่อมต่อกัน |
| Degree | "node นี้เชื่อมต่อกับคนอื่นมากแค่ไหน" | จำนวน edge ที่เชื่อมกับ node |
| Laplacian | "D ลบ A" | $L = D - A$ เมทริกซ์ที่ค่าลักษณะเฉพาะเผยโครงสร้างของกราฟ |
| Fiedler value | "Algebraic connectivity" | ค่าลักษณะเฉพาะที่เป็นศูนย์น้อยที่สุดของ $L$ ใช้วัดว่ากราฟเชื่อมต่อกันดีแค่ไหน |
| BFS | "การค้นหาทีละชั้น" | การเดินกราฟที่เยี่ยม neighbor ทั้งหมดก่อนจะลึกลงไป ใช้หา shortest path ได้ |
| DFS | "ลงลึกก่อน" | การเดินกราฟที่ตามเส้นทางหนึ่งไปจนสุดทางก่อนจะย้อนกลับ |
| Message passing | "Node คุยกับเพื่อนบ้าน" | แต่ละ node รวมข้อมูลจาก neighbor ของมัน เป็นหัวใจของ GNN |
| Spectral clustering | "แบ่งกลุ่มด้วย eigenvector" | แบ่งกราฟโดยใช้ eigenvector ของ Laplacian |
| Connected component | "ส่วนที่แยกออกมาต่างหาก" | subgraph สูงสุดที่ทุก node เข้าถึงทุก node อื่นได้ |

## อ่านเพิ่มเติม (Further Reading)

- **Kipf & Welling (2017)** -- "Semi-Supervised Classification with Graph Convolutional Networks" งานวิจัยที่ริเริ่ม GNN สมัยใหม่ แสดงว่า spectral graph convolution ลดรูปเป็น message passing ได้
- **Spielman (2012)** -- "Spectral Graph Theory" lecture notes บทนำฉบับสมบูรณ์เกี่ยวกับ Laplacian, spectral gap และการแบ่งกราฟ
- **Hamilton (2020)** -- "Graph Representation Learning" หนังสือที่ครอบคลุม GNN ตั้งแต่พื้นฐานจนถึงการประยุกต์ใช้
- **Bronstein et al. (2021)** -- "Geometric Deep Learning: Grids, Groups, Graphs, Geodesics, and Gauges" งานวิจัยที่รวมกรอบแนวคิดเข้าด้วยกัน
- **Veličković et al. (2018)** -- "Graph Attention Networks" ต่อยอด message passing ด้วยกลไก attention
