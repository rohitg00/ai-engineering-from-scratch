# การแปลงฟูเรียร์ (The Fourier Transform)

> ทุกสัญญาณคือผลรวมของคลื่นไซน์ การแปลงฟูเรียร์บอกคุณว่าคลื่นไซน์แต่ละตัวมีอะไรบ้าง

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lessons 01-04, 19 (complex numbers)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน DFT ตั้งแต่ศูนย์ และตรวจสอบผลกับ $O(N \log N)$ Cooley-Tukey FFT
- ตีความสัมประสิทธิ์ความถี่: ดึงแอมพลิจูด เฟส และ power spectrum ออกจากสัญญาณ
- ใช้ convolution theorem เพื่อทำ convolution ผ่านการคูณใน FFT
- เชื่อมการแยกองค์ประกอบความถี่ของฟูเรียร์เข้ากับ positional encoding ของ transformer และ convolution layer ของ CNN

## ปัญหา (The Problem)

การบันทึกเสียงคือลำดับของการวัดความดันตามเวลา ราคาหุ้นคือลำดับของค่าตามวัน ภาพคือตารางของความเข้มพิกเซลตามพื้นที่ ข้อมูลเหล่านี้ทั้งหมดอยู่ในโดเมนเวลา (หรือโดเมนพื้นที่) คุณเห็นค่าที่เปลี่ยนไปตาม index

แต่รูปแบบจำนวนมากมองไม่เห็นในโดเมนเวลา เสียงนี้คือโทนเดี่ยวหรือคอร์ด ราคาหุ้นนี้มีวงจรรายสัปดาห์หรือเปล่า ภาพนี้มี texture ที่ซ้ำกันไหม คำถามเหล่านี้เกี่ยวกับเนื้อหาความถี่ และโดเมนเวลาซ่อนมันไว้

การแปลงฟูเรียร์แปลงข้อมูลจากโดเมนเวลาไปเป็นโดเมนความถี่ โดยแยกสัญญาณออกเป็นคลื่นไซน์ที่มีความถี่ต่างกัน คลื่นไซน์แต่ละตัวมีแอมพลิจูด (แรงแค่ไหน) และเฟส (เริ่มตรงไหน) การแปลงฟูเรียร์บอกคุณได้ทั้งสองอย่าง

เรื่องนี้สำคัญกับ ML เพราะการคิดแบบโดเมนความถี่โผล่มาในหลายที่ Convolutional neural network ทำ convolution ซึ่งก็คือการคูณในโดเมนความถี่ Positional encoding ของ transformer ใช้การแยกความถี่เพื่อแทนตำแหน่ง โมเดลเสียง (speech recognition, music generation) ทำงานบน spectrogram ซึ่งคือการแทนเสียงในรูปความถี่ โมเดล time series ก็มองหารูปแบบที่เป็นคาบ การเข้าใจการแปลงฟูเรียร์จึงให้คำศัพท์ที่คุณต้องใช้เพื่อทำงานกับทั้งหมดนี้
## แนวคิด (The Concept)

### นิยามของ DFT

เมื่อกำหนดตัวอย่างสัญญาณ $N$ ตัว $x[0], x[1], \ldots, x[N-1]$ Discrete Fourier Transform จะให้สัมประสิทธิ์ความถี่ $N$ ตัว $X[0], X[1], \ldots, X[N-1]$:

```math
X[k] = \sum_{n=0}^{N-1} x[n] \, e^{-2\pi i k n/N} \qquad \text{for } k = 0, 1, \ldots, N-1
```

แต่ละ $X[k]$ เป็นจำนวนเชิงซ้อน ขนาด $\lvert X[k] \rvert$ แปรผันตรงกับแอมพลิจูดของความถี่ $k$ หากไม่ทำ normalization ไซน์จริงที่มีแอมพลิจูด $A$ และตกพอดีที่ bin $k$ จะได้ค่า $\lvert X[k] \rvert = AN/2$ ดังนั้นให้หารด้วย $N/2$ เพื่ออ่านค่าแอมพลิจูด เฟส $\angle X[k]$ บอกค่าการเลื่อนเฟสของความถี่นั้น

ประเด็นสำคัญคือ $e^{-2\pi i k n/N}$ คือ phasor ที่หมุนด้วยความถี่ $k$ DFT คำนวณ correlation ระหว่างสัญญาณกับความถี่ที่เว้นระยะเท่ากัน $N$ ความถี่ หากสัญญาณมีพลังงานที่ความถี่ $k$ ค่า correlation จะสูง หากไม่มี ค่าจะใกล้ศูนย์

### ความหมายของสัมประสิทธิ์แต่ละตัว

**$X[0]$: ส่วนประกอบ DC** คือผลรวมของตัวอย่างทั้งหมด ซึ่งแปรผันตรงกับค่าเฉลี่ย แทนค่า offset คงที่ (ความถี่ศูนย์) ของสัญญาณ

```math
X[0] = \sum_{n=0}^{N-1} x[n] \, e^0 = \text{sum of all samples}
```

**$X[k]$ สำหรับ $1 \le k \le N/2$: ความถี่บวก** $X[k]$ แทนความถี่ $k$ รอบต่อ $N$ ตัวอย่าง $k$ ที่มากขึ้นหมายถึงความถี่ที่สูงขึ้น (การแกว่งที่เร็วขึ้น)

**$X[N/2]$: ความถี่ Nyquist** ความถี่สูงสุดที่แทนได้ด้วยตัวอย่าง $N$ ตัว เหนือค่านี้จะเกิด aliasing คือความถี่สูงที่ปลอมตัวเป็นความถี่ต่ำ

**$X[k]$ สำหรับ $N/2 < k < N$: ความถี่ลบ** สำหรับสัญญาณค่าจริง $X[N-k] = \overline{X[k]}$ ความถี่ลบคือภาพสะท้อนของความถี่บวก นี่คือเหตุผลที่ข้อมูลที่มีประโยชน์อยู่ในสัมประสิทธิ์ $N/2 + 1$ ตัวแรก

### Inverse DFT

Inverse DFT สร้างสัญญาณเดิมกลับมาจากสัมประสิทธิ์ความถี่:

```math
x[n] = \frac{1}{N} \sum_{k=0}^{N-1} X[k] \, e^{2\pi i k n/N} \qquad \text{for } n = 0, 1, \ldots, N-1
```

ความแตกต่างจาก DFT แบบ forward มีเพียงสองจุด คือเครื่องหมายในเลขชี้กำลังเป็นบวก (ไม่ใช่ลบ) และมีตัวคูณ normalization $1/N$

Inverse DFT ให้การสร้างกลับที่สมบูรณ์แบบ ไม่มีข้อมูลสูญหาย คุณแปลงจาก time domain ไป frequency domain แล้วกลับมาได้โดยไม่มีความคลาดเคลื่อนเลย DFT คือการเปลี่ยน basis คือแสดงข้อมูลเดิมในระบบพิกัดอื่น

### FFT: ทำให้เร็วขึ้น

DFT ตามนิยามข้างต้นมีความซับซ้อน $O(N^2)$: สำหรับสัมประสิทธิ์ output แต่ละตัวจาก $N$ ตัว คุณต้องรวมตัวอย่าง input $N$ ตัว หาก $N$ = 1 ล้าน จะต้องคำนวณ $10^{12}$ ครั้ง

Fast Fourier Transform (FFT) ให้ผลลัพธ์เดิมด้วยความซับซ้อน $O(N \log N)$ เมื่อ $N$ = 1 ล้าน ก็ประมาณ 20 ล้านการคำนวณ แทนที่จะเป็นหนึ่งล้านล้าน นี่คือสิ่งที่ทำให้การวิเคราะห์ความถี่ใช้งานได้จริง

อัลกอริทึม Cooley-Tukey (FFT ที่นิยมที่สุด) ทำงานแบบ divide and conquer:

1. แยกสัญญาณเป็นตัวอย่างที่ index เป็นคู่และตัวอย่างที่ index เป็นคี่
2. คำนวณ DFT ของแต่ละครึ่งแบบ recursive
3. รวม DFT สองตัวขนาดครึ่งหนึ่งด้วย "twiddle factors" $e^{-2\pi i k/N}$

```math
\begin{aligned}
X[k] &= E[k] + e^{-2\pi i k/N} \, O[k] && \text{for } k = 0, \ldots, N/2 - 1 \\
X[k + N/2] &= E[k] - e^{-2\pi i k/N} \, O[k] && \text{for } k = 0, \ldots, N/2 - 1 \\[6pt]
\text{where } E &= \text{DFT of even-indexed samples} \\
O &= \text{DFT of odd-indexed samples}
\end{aligned}
```

ความสมมาตรทำให้แต่ละระดับของ recursion ใช้งาน $O(N)$ และมี $\log_2(N)$ ระดับ รวมแล้วได้ $O(N \log N)$

```mermaid
graph TD
    subgraph "8-point FFT (Cooley-Tukey)"
        X["x[0..7]<br/>8 samples"] -->|"split even/odd"| E["Even: x[0,2,4,6]"]
        X -->|"split even/odd"| O["Odd: x[1,3,5,7]"]
        E -->|"4-pt FFT"| EK["E[0..3]"]
        O -->|"4-pt FFT"| OK["O[0..3]"]
        EK -->|"combine with twiddle factors"| XK["X[0..7]"]
        OK -->|"combine with twiddle factors"| XK
    end
    subgraph "Complexity"
        C1["DFT: O(N^2) = 64 multiplications"]
        C2["FFT: O(N log N) = 24 multiplications"]
    end
```

FFT แบบ radix-2 ที่สร้างขึ้นในที่นี้จะเร็วที่สุดเมื่อความยาวสัญญาณเป็นเลขยกกำลังของ 2 เมื่อ sub-problem ใดมีความยาวเป็นเลขคี่ มันจะถอยกลับไปใช้ `dft` แบบธรรมดา ดังนั้นสัญญาณมักถูก zero-pad ให้ถึงเลขยกกำลังของ 2 ถัดไปเพื่อความเร็ว ไลบรารี FFT เช่น `numpy.fft` รองรับความยาวใดก็ได้ด้วยอัลกอริทึม mixed-radix แต่จะเร็วที่สุดเมื่อความยาวมี prime factor ขนาดเล็ก

### การวิเคราะห์สเปกตรัม

**power spectrum** คือ $\lvert X[k] \rvert^2$ คือขนาดกำลังสองของสัมประสิทธิ์ความถี่แต่ละตัว ซึ่งแสดงว่ามีพลังงานอยู่ที่ความถี่แต่ละค่าเท่าใด

**phase spectrum** คือ $\angle X[k]$ คือค่าการเลื่อนเฟสของแต่ละความถี่ สำหรับงานวิเคราะห์ส่วนใหญ่ คุณสนใจ power spectrum และมักไม่สนใจเฟส

```math
\begin{aligned}
\text{Power at frequency } k: \quad P[k] &= |X[k]|^2 = \mathop{\mathrm{Re}}(X[k])^2 + \mathop{\mathrm{Im}}(X[k])^2 \\
\text{Phase at frequency } k: \quad \phi[k] &= \mathop{\mathrm{atan2}}(\mathop{\mathrm{Im}}(X[k]), \mathop{\mathrm{Re}}(X[k]))
\end{aligned}
```

### ความละเอียดของความถี่

ความละเอียดของความถี่ใน DFT ขึ้นอยู่กับจำนวนตัวอย่าง $N$ และ sampling rate $f_s$

```math
\begin{aligned}
\text{Frequency of bin } k: \quad & f_k = k \cdot f_s / N \\
\text{Frequency resolution:} \quad & \Delta f = f_s / N \\
\text{Maximum frequency:} \quad & f_{\max} = f_s / 2 \quad \text{(Nyquist)}
\end{aligned}
```

หากต้องการแยกความถี่สองค่าที่อยู่ใกล้กัน คุณต้องใช้ตัวอย่างมากขึ้น หากต้องการจับความถี่สูง คุณต้องใช้ sampling rate ที่สูงขึ้น

### ทฤษฎีบท convolution

นี่คือหนึ่งในผลลัพธ์ที่สำคัญที่สุดของ signal processing และเกี่ยวข้องกับ CNN โดยตรง

**Convolution ใน time domain เท่ากับการคูณแบบ pointwise ใน frequency domain**

```math
\begin{aligned}
& x * h = \text{IFFT}(\text{FFT}(x) \cdot \text{FFT}(h)) \\[4pt]
& \text{where } * \text{ is convolution and } \cdot \text{ is element-wise multiplication}
\end{aligned}
```

เหตุผลที่เรื่องนี้สำคัญ:

- การ convolution โดยตรงของสัญญาณสองตัวที่มีความยาว $N$ และ $M$ ใช้ $O(NM)$ การคำนวณ
- การ convolution ด้วย FFT ใช้ $O(N \log N)$: แปลงทั้งสองสัญญาณ คูณ แล้วแปลงกลับ
- สำหรับ kernel ขนาดใหญ่ การ convolution ด้วย FFT เร็วขึ้นอย่างมาก
- นี่คือสิ่งที่เกิดขึ้นพอดีในชั้น convolution ที่มี receptive field ขนาดใหญ่

หมายเหตุ: DFT คำนวณ circular convolution (สัญญาณจะวนรอบ) สำหรับ linear convolution (ไม่มีการวนรอบ) ให้ zero-pad ทั้งสองสัญญาณให้มีความยาว $N + M - 1$ ก่อนคำนวณ

```mermaid
graph LR
    subgraph "Time Domain"
        TA["Signal x[n]"] -->|"convolve (slow: O(NM))"| TC["Output y[n]"]
        TB["Filter h[n]"] -->|"convolve"| TC
    end
    subgraph "Frequency Domain"
        FA["FFT(x)"] -->|"multiply (fast: O(N))"| FC["FFT(x) * FFT(h)"]
        FB["FFT(h)"] -->|"multiply"| FC
        FC -->|"IFFT"| FD["y[n]"]
    end
    TA -.->|"FFT"| FA
    TB -.->|"FFT"| FB
    FD -.->|"same result"| TC
```

### Windowing

DFT สมมติว่าสัญญาณเป็นคาบ คือมองตัวอย่าง $N$ ตัวเป็นหนึ่งคาบของสัญญาณที่ซ้ำไม่สิ้นสุด หากสัญญาณไม่เริ่มและจบที่ค่าเดียวกัน จะเกิดความไม่ต่อเนื่องที่ขอบ ซึ่งปรากฏเป็นความถี่สูงที่ไม่มีอยู่จริง เรียกว่า spectral leakage

Windowing ลด leakage ด้วยการทำให้สัญญาณค่อย ๆ ลดลงเป็นศูนย์ที่ปลายทั้งสองข้างก่อนคำนวณ DFT

Window ที่ใช้บ่อย:

| Window | รูปร่าง | ความกว้าง main lobe | ระดับ side lobe | กรณีการใช้งาน |
|--------|-------|----------------|-----------------|----------|
| Rectangular | แบน (ไม่มี window) | แคบที่สุด | สูงที่สุด (-13 dB) | เมื่อสัญญาณเป็นคาบพอดีใน N ตัวอย่าง |
| Hann | raised cosine | ปานกลาง | ต่ำ (-31 dB) | การวิเคราะห์สเปกตรัมทั่วไป |
| Hamming | modified cosine | ปานกลาง | ต่ำกว่า (-42 dB) | การประมวลผลเสียง การวิเคราะห์เสียงพูด |
| Blackman | triple cosine | กว้าง | ต่ำมาก (-58 dB) | เมื่อการกด side lobe สำคัญมาก |

```math
\begin{aligned}
\text{Hann window:} \quad & w[n] = 0.5 \left(1 - \cos\frac{2\pi n}{N-1}\right) \\
\text{Hamming window:} \quad & w[n] = 0.54 - 0.46 \cos\frac{2\pi n}{N-1}
\end{aligned}
```

ใช้ window โดยคูณแบบ element-wise กับสัญญาณก่อนทำ DFT: `X = DFT(x * w)`

### คุณสมบัติของ DFT

| คุณสมบัติ | Time Domain | Frequency Domain |
|----------|-------------|-----------------|
| ความเป็นเชิงเส้น | $ax + by$ | $aX + bY$ |
| การเลื่อนเวลา | $x[n - k]$ | $X[f] e^{-2\pi i f k/N}$ |
| การเลื่อนความถี่ | $x[n] e^{2\pi i f_0 n/N}$ | $X[f - f_0]$ |
| Convolution | $x * h$ | $X \cdot H$ (pointwise) |
| การคูณ | $x \cdot h$ (pointwise) | $X * H$ (circular convolution, scaled by $1/N$) |
| ทฤษฎีบทของ Parseval | $\sum \lvert x[n] \rvert^2$ | $\frac{1}{N} \sum \lvert X[k] \rvert^2$ |
| Conjugate symmetry (input ค่าจริง) | $x[n]$ ค่าจริง | $X[k] = \overline{X[N-k]}$ |

ทฤษฎีบทของ Parseval ระบุว่าพลังงานรวมเท่ากันในทั้งสอง domain พลังงานถูกอนุรักษ์ผ่านการแปลง

### ความเชื่อมโยงกับ positional encoding

Transformer ต้นฉบับใช้ sinusoidal positional encoding:

```math
\begin{aligned}
PE(pos, 2i) &= \sin\left(pos / 10000^{2i/d_{\text{model}}}\right) \\
PE(pos, 2i+1) &= \cos\left(pos / 10000^{2i/d_{\text{model}}}\right)
\end{aligned}
```

แต่ละคู่มิติ $(2i, 2i+1)$ แกว่งที่ความถี่ต่างกัน ความถี่เว้นระยะแบบ geometric จากสูง (มิติ 0,1) ไปต่ำ (มิติท้ายสุด) วิธีนี้ทำให้แต่ละตำแหน่งมีรูปแบบเฉพาะในทุกแถบความถี่ คล้ายกับที่สัมประสิทธิ์ Fourier ระบุสัญญาณหนึ่งได้อย่างเฉพาะเจาะจง

คุณสมบัติหลักที่ได้มีดังนี้:

- **Uniqueness:** ไม่มีตำแหน่งสองตำแหน่งใดที่มี encoding เหมือนกัน
- **Bounded values:** sin และ cos อยู่ในช่วง $[-1, 1]$ เสมอ
- **Relative position:** encoding ของตำแหน่ง $p+k$ เขียนเป็นฟังก์ชันเชิงเส้นของ encoding ที่ตำแหน่ง $p$ ได้ โมเดลจึงเรียนรู้การ attend ไปยังตำแหน่งสัมพัทธ์ได้

### ความเชื่อมโยงกับ CNN

ชั้น convolution ใช้ filter (kernel) ที่เรียนรู้ได้กับ input โดยเลื่อนไปตามสัญญาณหรือภาพ ในเชิงคณิตศาสตร์ นี่คือการดำเนินการ convolution

ตามทฤษฎีบท convolution สิ่งนี้เทียบเท่ากับ:
1. ทำ FFT กับ input
2. ทำ FFT กับ kernel
3. คูณใน frequency domain
4. ทำ IFFT กับผลลัพธ์

การ implement CNN มาตรฐานใช้ direct convolution (เร็วกว่าสำหรับ kernel 3x3 ขนาดเล็ก) แต่สำหรับ kernel ขนาดใหญ่หรือการ convolution แบบ global วิธีที่ใช้ FFT เร็วกว่าอย่างมาก สถาปัตยกรรมบางแบบ (เช่น FNet) แทนที่ attention ทั้งหมดด้วย FFT ได้ความแม่นยำที่ใกล้เคียงกัน โดยใช้ความซับซ้อน $O(N \log N)$ แทน $O(N^2)$

### Spectrogram และ Short-Time Fourier Transform

FFT เพียงครั้งเดียวให้เนื้อหาความถี่ของสัญญาณทั้งหมด แต่ไม่บอกว่าความถี่เหล่านั้นเกิดขึ้นเมื่อใด chirp (สัญญาณที่ความถี่เพิ่มขึ้นตามเวลา) กับ chord (ทุกความถี่มีอยู่พร้อมกัน) อาจมี magnitude spectrum เหมือนกันได้

Short-Time Fourier Transform (STFT) แก้ปัญหานี้ด้วยการคำนวณ FFT บนหน้าต่างของสัญญาณที่ซ้อนทับกัน ผลลัพธ์คือ spectrogram ซึ่งเป็นการแทนค่าสองมิติ โดยมีเวลาอยู่แกนหนึ่งและความถี่อยู่อีกแกนหนึ่ง ความเข้มที่แต่ละจุดแสดงพลังงานที่ความถี่นั้นในเวลานั้น

```
STFT procedure:
1. Choose a window size (e.g., 1024 samples)
2. Choose a hop size (e.g., 256 samples -- 75% overlap)
3. For each window position:
   a. Extract the windowed segment
   b. Apply a Hann/Hamming window
   c. Compute FFT
   d. Store the magnitude spectrum as one column of the spectrogram
```

Spectrogram เป็น input representation มาตรฐานของโมเดล ML ด้านเสียง โมเดลการรู้จำเสียงพูด (Whisper, DeepSpeech) ทำงานบน mel-spectrogram ซึ่งเป็น spectrogram ที่ความถี่ถูก map ไปยัง mel scale ซึ่งสอดคล้องกับการรับรู้ระดับเสียงของมนุษย์ได้ดีกว่า

### Aliasing

หากสัญญาณมีความถี่เหนือ $f_s/2$ (ความถี่ Nyquist) การ sampling ที่ rate $f_s$ จะสร้างสำเนาแบบ alias สัญญาณ 90 Hz ที่ sample ที่ 100 Hz จะดูเหมือนสัญญาณ 10 Hz ทุกประการ ไม่มีทางแยกแยะได้จากตัวอย่างเพียงอย่างเดียว

```
Example:
  True signal: 90 Hz sine wave
  Sampling rate: 100 Hz
  Apparent frequency: 100 - 90 = 10 Hz

  The samples from the 90 Hz signal at 100 Hz sampling rate
  are identical to the samples from a 10 Hz signal.
  No amount of math can recover the original 90 Hz.
```

นี่คือเหตุผลที่ analog-to-digital converter มี anti-aliasing filter ซึ่งตัดความถี่ที่สูงกว่า Nyquist ออกก่อนการ sampling ใน ML aliasing เกิดขึ้นเมื่อ downsample feature map โดยไม่มี low-pass filter ที่เหมาะสม บาง architecture แก้ปัญหานี้ด้วย anti-aliased pooling layer

### Zero-padding ไม่ได้เพิ่มความละเอียด

ความเข้าใจผิดที่พบบ่อย: การ zero-pad สัญญาณก่อน FFT ทำให้ความละเอียดของความถี่ดีขึ้น จริง ๆ แล้วไม่ใช่ Zero-padding เป็นการ interpolate ระหว่าง frequency bin ที่มีอยู่ ทำให้สเปกตรัมดูเรียบขึ้น แต่ไม่สามารถเผยรายละเอียดความถี่ที่ไม่มีอยู่ในตัวอย่างเดิมได้

ความละเอียดของความถี่ที่แท้จริงขึ้นอยู่กับเวลาการสังเกต $T = N / f_s$ เท่านั้น เพื่อแยกสองความถี่ที่ห่างกัน $\Delta f$ คุณต้องมีข้อมูลอย่างน้อย $T = 1 / \Delta f$ วินาที ไม่ว่า zero-padding จะเพิ่มมากเท่าใด ก็ไม่เปลี่ยนขีดจำกัดพื้นฐานนี้

```figure
fourier-synthesis
```
## สร้างเอง (Build It)

### ขั้นที่ 1: DFT ตั้งแต่ศูนย์

$O(N^2)$ DFT ได้มาจากนิยามโดยตรง

```python
import math

class Complex:
    ...

def dft(x):
    N = len(x)
    result = []
    for k in range(N):
        total = Complex(0, 0)
        for n in range(N):
            angle = -2 * math.pi * k * n / N
            w = Complex(math.cos(angle), math.sin(angle))
            xn = x[n] if isinstance(x[n], Complex) else Complex(x[n])
            total = total + xn * w
        result.append(total)
    return result
```

### ขั้นที่ 2: Inverse DFT

โครงสร้างเหมือนกัน แต่ exponent เป็นบวก และหารด้วย $N$

```python
def idft(X):
    N = len(X)
    result = []
    for n in range(N):
        total = Complex(0, 0)
        for k in range(N):
            angle = 2 * math.pi * k * n / N
            w = Complex(math.cos(angle), math.sin(angle))
            total = total + X[k] * w
        result.append(Complex(total.real / N, total.imag / N))
    return result
```

### ขั้นที่ 3: FFT (Cooley-Tukey)

FFT แบบ recursive ต้องการความยาวที่เป็นเลขยกกำลังของ 2 แบ่งสัญญาณออกเป็นดัชนีคู่และคี่ เรียกซ้ำ แล้วรวมผลด้วย twiddle factor

```python
def fft(x):
    N = len(x)
    if N <= 1:
        return [x[0] if isinstance(x[0], Complex) else Complex(x[0])]
    if N % 2 != 0:
        return dft(x)

    even = fft([x[i] for i in range(0, N, 2)])
    odd = fft([x[i] for i in range(1, N, 2)])

    result = [Complex(0)] * N
    for k in range(N // 2):
        angle = -2 * math.pi * k / N
        twiddle = Complex(math.cos(angle), math.sin(angle))
        t = twiddle * odd[k]
        result[k] = even[k] + t
        result[k + N // 2] = even[k] - t
    return result
```

### ขั้นที่ 4: ฟังก์ชันช่วยวิเคราะห์สเปกตรัม

```python
def power_spectrum(X):
    return [xk.real ** 2 + xk.imag ** 2 for xk in X]

def convolve_fft(x, h):
    N = len(x) + len(h) - 1
    padded_N = 1
    while padded_N < N:
        padded_N *= 2

    x_padded = x + [0.0] * (padded_N - len(x))
    h_padded = h + [0.0] * (padded_N - len(h))

    X = fft(x_padded)
    H = fft(h_padded)

    Y = [xk * hk for xk, hk in zip(X, H)]

    y = idft(Y)
    return [y[n].real for n in range(N)]
```

## ใช้งานจริง (Use It)

สำหรับงานจริง ให้ใช้ FFT ของ numpy ซึ่งทำงานบนไลบรารี C ที่ปรับแต่งมาอย่างดี

```python
import numpy as np

signal = np.sin(2 * np.pi * 5 * np.arange(256) / 256)
spectrum = np.fft.fft(signal)
freqs = np.fft.fftfreq(256, d=1/256)

power = np.abs(spectrum) ** 2

positive_freqs = freqs[:len(freqs)//2]
positive_power = power[:len(power)//2]
```

สำหรับ windowing และการวิเคราะห์สเปกตรัมขั้นสูงขึ้น:

```python
from scipy.signal import windows, stft

window = windows.hann(256)
windowed = signal * window
spectrum = np.fft.fft(windowed)
```

สำหรับ convolution:

```python
from scipy.signal import fftconvolve

result = fftconvolve(signal, kernel, mode='full')
```

สำหรับ spectrogram:

```python
from scipy.signal import stft

frequencies, times, Zxx = stft(signal, fs=sample_rate, nperseg=256)
spectrogram = np.abs(Zxx) ** 2
```

เมทริกซ์ spectrogram มีรูปร่างเป็น (n_frequencies, n_time_frames) แต่ละคอลัมน์คือ power spectrum ในช่วงเวลาหนึ่ง ๆ นี่คือ input ที่โมเดล ML ด้านเสียงใช้

## ส่งมอบ (Ship It)

รัน `code/fourier.py` เพื่อสร้าง `outputs/prompt-spectral-analyzer.md` เวอร์ชัน TypeScript คือ `code/fourier.ts` ซึ่งเขียนไฟล์เดียวกัน

## แบบฝึกหัด (Exercises)

1. **การระบุโทนบริสุทธิ์** สร้างสัญญาณที่มีคลื่น sine เพียงลูกเดียวที่ความถี่ไม่ทราบค่า (ระหว่าง 1 ถึง 50 Hz) สุ่มตัวอย่างที่ 128 Hz เป็นเวลา 1 วินาที ใช้ DFT ของคุณระบุความถี่ แล้วตรวจสอบว่าคำตอบตรงกัน จากนั้นเพิ่ม Gaussian noise ที่ standard deviation 0.5 แล้วทำซ้ำ noise มีผลต่อสเปกตรัมอย่างไร

2. **ตรวจสอบ FFT เทียบกับ DFT** สร้างสัญญาณสุ่มที่มีความยาว 64 คำนวณทั้ง DFT ($O(N^2){}$) และ FFT ตรวจสอบว่าค่าสัมประสิทธิ์ทั้งหมดตรงกันภายในค่าคลาดเคลื่อน 1e-10 จับเวลาทั้งสองฟังก์ชันบนสัญญาณที่มีความยาว 256, 512, 1024 และ 2048 พล็อตอัตราส่วนของเวลา DFT ต่อเวลา FFT

3. **พิสูจน์ทฤษฎีบท convolution ด้วยตัวอย่าง** สร้างสัญญาณ x = [1, 2, 3, 4, 0, 0, 0, 0] และ filter h = [1, 1, 1, 0, 0, 0, 0, 0] คำนวณ circular convolution ของทั้งสองโดยตรง (ใช้ nested loop) จากนั้นคำนวณผ่าน FFT (transform คูณกัน แล้ว inverse transform) ตรวจสอบว่าผลลัพธ์ตรงกัน จากนั้นทำ linear convolution โดยการเติมศูนย์อย่างเหมาะสม

4. **ผลกระทบของ windowing** สร้างสัญญาณที่เป็นผลรวมของคลื่น sine สองลูกที่ความถี่ 10 Hz และ 12 Hz (ใกล้กันมาก) สุ่มตัวอย่างที่ 128 Hz เป็นเวลา 1 วินาที คำนวณ power spectrum โดยไม่ใช้ window, ใช้ Hann window และใช้ Hamming window window ใดทำให้แยกยอดสองยอดได้ง่ายที่สุด เพราะเหตุใด

5. **การวิเคราะห์ positional encoding** สร้าง sinusoidal positional encoding สำหรับ d_model = 128 และ max_pos = 512 สำหรับแต่ละคู่ตำแหน่ง $(p_1, p_2)$ ให้คำนวณ dot product ของ encoding ทั้งสอง แสดงว่า dot product ขึ้นอยู่กับ $\lvert p_1 - p_2 \rvert$ เท่านั้น ไม่ได้ขึ้นอยู่กับตำแหน่งสัมบูรณ์ dot product เปลี่ยนแปลงอย่างไรเมื่อระยะห่างเพิ่มขึ้น

### คำใบ้

**แบบฝึกหัดที่ 1.** เมื่อมี 128 ตัวอย่างในช่วง 1 วินาที bin $k$ คือ $k$ Hz ดังนั้นสำหรับความถี่ที่เป็นจำนวนเต็ม ดัชนีของค่ามากที่สุดในช่วง bin 1 ถึง 63 คือความถี่นั้น เลือกความถี่ที่เป็นจำนวนเต็มเฮิรตซ์ ความถี่ที่อยู่ระหว่างสอง bin จะกระจายไปยัง bin ข้างเคียง และยอดจะให้ค่าเพียง bin ที่ใกล้ที่สุด ใช้ `generate_signal` และ `magnitude_spectrum` หลังจากเพิ่ม noise ให้ตรวจสอบว่ายอดยังอยู่ที่ bin เดิม ขณะที่ bin อื่นสูงขึ้น

**แบบฝึกหัดที่ 2.** ใช้ความยาวที่เป็นเลขยกกำลังของ 2 เพราะ `fft` แบ่งสัญญาณออกเป็นครึ่ง ๆ ตรวจสอบ `max(abs(a - b))` ตลอดทั้งค่าสัมประสิทธิ์ทั้งหมด อัตราส่วนของเวลาควรเพิ่มขึ้นโดยประมาณตาม $N / \log_2 N$

**แบบฝึกหัดที่ 3.** สำหรับ circular convolution ให้คำนวณ $y[n] = \sum_k h[k] x[(n-k) \bmod 8]$ ด้วยมือสำหรับ $n$ = 0, 1 และ 2 แล้วเปรียบเทียบค่าสามค่าแรกของ `convolve_direct` และ `convolve_fft` linear convolution มีความยาว 4 + 3 - 1 = 6 ดังนั้นให้ตรวจสอบก่อนว่าความยาว 8 เพียงพออยู่แล้วหรือไม่

**แบบฝึกหัดที่ 4.** ใช้ `hann_window`, `hamming_window`, `apply_window` และ `power_spectrum` แล้วนับจำนวนยอดที่แยกจากกันระหว่าง 9 ถึง 13 Hz เพราะทั้ง 10 Hz และ 12 Hz ต่างครบจำนวนรอบเต็มใน 1 วินาที จึงอาจไม่มี window ใดดูดีที่สุด ทำซ้ำด้วย 10.5 Hz และ 12.5 Hz เพื่อดู leakage ที่ window ช่วยลดลง

**แบบฝึกหัดที่ 5.** คำนวณ encoding แต่ละตัวด้วย `positional_encoding(pos, 128)` เปรียบเทียบ dot product ของตำแหน่ง (0, 10) กับ dot product ของ (100, 110) ค่าทั้งสองต้องตรงกันโดยประมาณถึง 1e-10 จากนั้นพล็อต dot product เทียบกับ $\lvert p_1 - p_2 \rvert$ สำหรับ $p_1$ ที่คงที่ค่าหนึ่ง

## คำศัพท์สำคัญ (Key Terms)

| Term | What it means |
|------|---------------|
| DFT (Discrete Fourier Transform) | แปลง $N$ ตัวอย่างในโดเมนเวลาให้เป็น $N$ ค่าสัมประสิทธิ์ในโดเมนความถี่ แต่ละค่าสัมประสิทธิ์คือ correlation กับ complex sinusoid ที่ความถี่นั้น |
| FFT (Fast Fourier Transform) | อัลกอริทึม $O(N \log N)$ สำหรับคำนวณ DFT อัลกอริทึม Cooley-Tukey แบ่งดัชนีคู่/คี่แบบเรียกซ้ำ |
| Inverse DFT | สร้างสัญญาณในโดเมนเวลากลับจากค่าสัมประสิทธิ์ความถี่ ใช้สูตรเดียวกับ DFT แต่กลับเครื่องหมาย exponent และใช้การปรับสเกลด้วย $1/N$ |
| Frequency bin | ดัชนี $k$ แต่ละตัวใน output ของ DFT แทนความถี่ $k f_s/N$ Hz "bin" คือช่องความถี่แบบไม่ต่อเนื่อง |
| DC component | $X[0]$ คือค่าสัมประสิทธิ์ที่ความถี่ศูนย์ แปรผันตามค่าเฉลี่ยของสัญญาณ |
| Nyquist frequency | $f_s/2$ คือความถี่สูงสุดที่แทนได้ที่ sampling rate $f_s$ ความถี่ที่สูงกว่านี้จะเกิด aliasing |
| Power spectrum | $\lvert X[k] \rvert^2$ คือขนาดยกกำลังสองของค่าสัมประสิทธิ์ความถี่แต่ละตัว แสดงการกระจายของพลังงานตามความถี่ |
| Phase spectrum | $\angle X[k]$ คือ phase offset ของแต่ละองค์ประกอบความถี่ มักถูกละไว้ในการวิเคราะห์ |
| Spectral leakage | ความถี่ปลอมที่เกิดจากการมองสัญญาณที่ไม่เป็นคาบว่าเป็นคาบ ลดลงได้ด้วย windowing |
| Window function | ฟังก์ชันค่อย ๆ ลดทอน (Hann, Hamming, Blackman) ที่ใช้ก่อน DFT เพื่อลด spectral leakage |
| Twiddle factor | $e^{-2\pi i k/N}$ ซึ่งเป็น complex exponential ที่ใช้รวม sub-DFT ในการคำนวณ butterfly ของ FFT |
| Convolution theorem | Convolution ในโดเมนเวลาเท่ากับการคูณแบบ pointwise ในโดเมนความถี่ เป็นพื้นฐานของ signal processing และ CNN |
| Circular convolution | Convolution ที่สัญญาณวนกลับ นี่คือสิ่งที่ DFT คำนวณได้ตามธรรมชาติ |
| Linear convolution | Convolution มาตรฐานที่ไม่มีการวนกลับ ทำได้โดยการเติมศูนย์ก่อน DFT |
| Parseval's theorem | พลังงานรวมคงที่ผ่าน Fourier transform $\sum \lvert x[n] \rvert^2 = \frac{1}{N} \sum \lvert X[k] \rvert^2$ |
| Aliasing | เมื่อความถี่ที่สูงกว่า Nyquist ปรากฏเป็นความถี่ที่ต่ำกว่า เพราะ sampling rate ไม่เพียงพอ |

## อ่านเพิ่มเติม (Further Reading)

- [Cooley & Tukey: An Algorithm for the Machine Calculation of Complex Fourier Series (1965)](https://www.ams.org/journals/mcom/1965-19-090/S0025-5718-1965-0178586-1/) - เอกสารต้นฉบับของ FFT ที่เปลี่ยนแปลงวงการคอมพิวติง
- [3Blue1Brown: But what is the Fourier Transform?](https://www.youtube.com/watch?v=spUNpyF58BY) - บทนำแบบภาพที่ดีที่สุดสำหรับ Fourier transform
- [Lee-Thorp et al.: FNet: Mixing Tokens with Fourier Transforms (2021)](https://arxiv.org/abs/2105.03824) - แทนที่ self-attention ด้วย FFT ใน transformer
- [Smith: The Scientist and Engineer's Guide to Digital Signal Processing](http://www.dspguide.com/) - ตำราออนไลน์ฟรีที่ครอบคลุม FFT, windowing และการวิเคราะห์สเปกตรัมอย่างละเอียด
- [Vaswani et al.: Attention Is All You Need (2017)](https://arxiv.org/abs/1706.03762) - sinusoidal positional encoding ที่ได้มาจากการแยกองค์ประกอบความถี่ของ Fourier
- [Radford et al.: Whisper (2022)](https://arxiv.org/abs/2212.04356) - speech recognition ที่ใช้ mel-spectrogram เป็น input representation
