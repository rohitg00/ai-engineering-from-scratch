# ReWOO và kế hoạch và thực hiện: Kế hoạch tách rời

> Trưởng của ông báo cáo dân số 503 triệu người, tìm kiếm thất bại, và công cụ tiếp theo đã tròn mã lỗi.

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop)
**Time:** ~60 minutes

## Mục tiêu học tập

- Giải thích khi một lập kế hoạch riêng biệt làm giảm số lượng token nhập.
- Xây dựng một kế hoạch và thực hiện các bước của nó theo thứ tự phụ thuộc.
- Blok các tính toán phụ thuộc vào một tìm kiếm thất bại và giữ kết quả độc lập.
- Quyết định khi nào một quan sát mới đòi hỏi một kế hoạch khác.
- Giải thích vai trò của kế hoạch tổng hợp trong đào tạo các đại lý web.

## Vấn đề

Bạn cần dân số đô thị của thủ đô Pháp, tròn xuống còn gần nhất triệu. Bạn có thể xác định tính toán trước khi bạn biết tên của thành phố.

Viết câu hỏi thứ hai như `population of #E1`Nếu cuộc tìm kiếm đầu tiên đưa về Paris, người hành quyết có thể lấp đầy thành phố mà không yêu cầu người mẫu lập kế hoạch lại.

Bây giờ giả sử tìm kiếm thứ hai trở lại`error: 503 unavailable`Một hàm lấy số đầu tiên sẽ xoay quanh 503.`503 million`, tính toán trông giống như thành công.

Người thực thi biết chính xác kết quả nào cần tính toán. Sử dụng thông tin đó để ngăn chặn cuộc gọi.

## Khái niệm

### Ba vai diễn

Một lập kế hoạch ReWOO chọn các công cụ trước khi nó thấy bất kỳ quan sát nào. Nó tạo ra một biểu đồ đường trục trục hướng (DAG).

| Role | Input | Output |
|------|-------|--------|
| Planner | User question | Plan with references such as `#E1` |
| Workers | Tool arguments with resolved references | Evidence or a failure for each step |
| Solver | Question, plan and worker results | Answer with any missing facts marked unavailable |

Các bước độc lập có thể chạy song song. Demo chạy chúng theo trình tự để bạn có thể kiểm tra từng quyết định.

### Chi phí token

Trong vòng lặp ReAct giữ toàn bộ lịch sử, mô hình đọc lại từng quan sát ở mỗi lượt sau. Nếu mỗi bước thêm cùng một lượng văn bản, tổng số đầu vào trên tất cả các lượt tăng gấp đôi.

ReWOO có thể sử dụng một cuộc gọi mô hình để lập kế hoạch và một để giải quyết.

[Table 2 of the ReWOO paper](https://arxiv.org/pdf/2305.18323#page=7)báo cáo các kết quả sau trên HotpotQA.

| Method | Average tokens | Accuracy |
|--------|---------------:|---------:|
| ReAct | 9,795.1 | 40.8% |
| ReWOO | 1,986.2 | 42.4% |

ReWOO đã sử dụng khoảng một phần năm của các token trong thí nghiệm này. Độ chính xác tăng 1,6 điểm phần trăm. Chia lợi nhuận đó bằng 40,8% ban đầu để có được sự cải thiện tương đối khoảng 3,9%.

### Một bước thất bại và một bước bị chặn cần sửa chữa khác nhau

Nếu tìm kiếm dân số thất bại, hãy điều tra dịch vụ tìm kiếm. Nếu vòng không bao giờ chạy vì đầu vào của nó bị thiếu, việc thử lại chức năng vòng không thể giúp đỡ.

Đặt từng kết quả trong `results`. Tác giả chỉ có các giá trị thành công vào `evidence`Một bước chỉ có thể chạy khi mọi tham chiếu nó sử dụng xuất hiện trong bản đồ đó.

Một thông tin nhập khẩu thiếu cũng ngăn chặn người tiêu dùng gián tiếp. Nếu một báo cáo cần cả dân số tròn và một thành phố thứ hai, việc tìm thấy thành phố thứ hai một mình không thể hoàn thành báo cáo.

### Phân lọc máy kế hoạch

Người lập kế hoạch thấy câu hỏi trước khi bất kỳ công cụ nào chạy. Do đó bạn có thể đào tạo một mô hình nhỏ hơn về câu hỏi và lập kế hoạch cặp từ mô hình lớn hơn.

### Kế hoạch và thực hiện

Một kế hoạch cố định hoạt động khi một kết quả mới chỉ thay đổi một lập luận. Một người lập kế hoạch lại có thể thay đổi các bước tự khi một kết quả thay đổi nhiệm vụ.

Giả sử bạn cần dân số trong giới hạn thành phố và tìm kiếm trả lại một ước tính khu vực đô thị cuộc gọi thành công và các đơn vị phù hợp.

### Kế hoạch và hành động

Plan-and-Act đào tạo một lập kế hoạch cho các nhiệm vụ dài hơn như điều hướng web. Nó tạo ra các kế hoạch từ các chuỗi hành động ví dụ.

### Khi nào để chọn

| Pattern | When |
|---------|------|
| ReAct | You need each observation to choose the next action |
| ReWOO | You know the dependencies before the first tool call |
| Plan-and-Execute | Some results require a change to the remaining steps |
| Plan-and-Act | You can train on long web or mobile action sequences |
| Tree of Thoughts | You can compare several candidate paths before choosing one (Lesson 04) |

Để tìm kiếm và tổng kết một lần, hãy gọi trực tiếp cho công cụ.

```figure
rewoo-plan
```

## Hãy xây dựng nó

Thả cả hai thực hiện từ thư mục bài học.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Cuộc chạy đầu tiên sử dụng một số lượng dân số metro mô phỏng của `11.2 million`E1 tìm thấy Paris, E2 tìm kiếm dân số của nó, và E3 vòng kết quả đến `11 million`. Demo so sánh tính toán nhân vật cho hai chiến lược thực hiện.

Lần thứ hai giới thiệu một lỗi tìm kiếm và thêm một tìm kiếm độc lập cho thủ đô của Đức.

```text
FAILED LOOKUP
  E1 -> Paris
  E2 -> error: 503 unavailable
  E3 -> blocked: E2
  E4 -> Berlin
```

Người giải quyết báo cáo Paris và đánh dấu dân số không sẵn sàng.

Dòng demo dành cho tiền tố`error:`trong các công cụ của bạn, trả lại một trường trạng thái riêng biệt để văn bản thông thường không thể thay đổi trạng thái thực hiện.

Chức năng tròn cũng kiểm tra các đơn vị. Thay đổi tìm kiếm thất bại để trả lại `HTTP 503`E2 bây giờ trả lại một chuỗi mà registry chấp nhận. E3 chạy và từ chối đầu vào sai.

### Kiểm tra các cuộc gọi

Thực hiện các bài kiểm tra cho việc thực hiện của bạn.

```bash
python3 -m unittest discover -s code/tests -v
npx tsx --test code/tests/evidence.test.ts
```

Cả hai trường hợp thất bại đều tạo ra câu trả lời cuối cùng tương tự. Các thử nghiệm kiểm tra rằng E3 đã nhận được không gọi trong trường hợp đầu tiên và một trong trường hợp thứ hai. Một thử nghiệm chỉ đọc câu trả lời cuối cùng sẽ bỏ lỡ một cuộc gọi công cụ không cần thiết.

## Sử dụng nó

Giữ ID và sửa đổi của mỗi đầu vào được sử dụng trong một phép tính. Nếu một nguồn sửa đổi E2, đánh dấu E3 và bất kỳ kết quả nào được dẫn xuất từ E3 như lỗi thời. Giữ E1 và E4 nếu đầu vào của họ vẫn còn hợp lệ.

Bạn có thể lặp lại một tính toán về giá trị đã sửa đổi. Nếu một bước sau đã cố gắng gửi email báo cáo, hãy kiểm tra hồ sơ giao hàng trước.

## Chuyển nó

Sử dụng `outputs/skill-rewoo-planner.md`để biến một yêu cầu và một danh mục công cụ thành một kế hoạch được xác nhận. Kiểm tra các bước vẫn có thể chạy nếu tìm kiếm thất bại.

## Các bài tập

1. Thêm E5 để kết hợp kết quả của E3 và E4. Kiểm tra xem một E2 thất bại chặn E3 và E5 trong khi E4 vẫn chạy.
2. Bắt đầu với một kế hoạch thành công bốn bước.`11.2 million metro`đến`11.8 million metro`- Tái tính E3 và xác minh rằng không có tìm kiếm vốn được chạy lại.
3. Xác định những gì người tái lập kế hoạch phải thay đổi khi nguồn trả lại khu vực địa lý sai.
4. Thực hiện tìm kiếm độc lập song song. So sánh thời gian qua và số cuộc gọi với phiên bản theo trình tự.
5. So sánh kế hoạch của một mô hình nhỏ hơn và một giáo viên lớn hơn.

## Các điều khoản chính

| Term | Meaning |
|------|---------|
| ReWOO | Reasoning Without Observation. The planner specifies calls before workers collect results. |
| Plan-and-Execute | An executor runs planned steps and can request a revised plan. |
| Plan-and-Act | A planner trained on synthetic plans guides the actions of an executor. |
| Evidence reference | A placeholder such as `#E1` for the successful result of a named step. |
| Planner distillation | Training a smaller planner on plans produced by a larger model. |
| Blocked step | A step the executor skips because a required input is unavailable. |

## Đọc thêm

- [Xu et al., ReWOO: Decoupling Reasoning from Observations (arXiv:2305.18323)](https://arxiv.org/abs/2305.18323)
- [Erdogan et al., Plan-and-Act (arXiv:2503.09572)](https://arxiv.org/abs/2503.09572)
- [LangGraph Plan-and-Execute tutorial](https://docs.langchain.com/oss/python/langgraph/overview)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
