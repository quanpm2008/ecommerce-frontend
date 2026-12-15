export type PolicySection = {
  id: string
  heading: string
  points: string[]
}

export type PolicyDoc = {
  id: string
  title: string
  audience: 'PUBLIC' | 'SELLER'
  kind: 'policy' | 'faq'
  sections: PolicySection[]
}

export const POLICY_DOCS: PolicyDoc[] = [
  {
    id: '04-thanh-toan-giao-nhan-huy-don',
    title: 'Thanh toán, Xử lý đơn hàng, Hủy đơn & Đổi trả',
    audience: 'PUBLIC',
    kind: 'policy',
    sections: [
      {
        id: 'muc-1',
        heading: '1. Phạm vi Thanh toán & Giao nhận trên nền tảng',
        points: [
          'Thanh toán, ví điện tử và giao hàng trên hệ thống hiện vận hành ở chế độ mô phỏng qua bộ giả lập nội bộ, không phát sinh giao dịch tiền thật.',
          'Nền tảng chưa tích hợp đơn vị vận chuyển bên ngoài; tiến trình giao hàng thể hiện trực tiếp qua trạng thái xử lý đơn trên hệ thống.',
        ],
      },
      {
        id: 'muc-2',
        heading: '2. Thời hạn chờ thanh toán (15 phút) & Thanh toán muộn',
        points: [
          'Mỗi phiên thanh toán có thời hạn chờ 15 phút kể từ khi tạo phiên; thanh toán 1 lần cho toàn bộ các đơn thuộc phiên đó.',
          'Hết 15 phút mà chưa thanh toán thành công (và không có giao dịch đang chờ), phiên tự động đóng (EXPIRED) và giải phóng tồn kho giữ chỗ.',
          'Nếu thanh toán thành công muộn sau khi phiên đã đóng, hệ thống không mở lại đơn cũ mà tự động tạo yêu cầu hoàn tiền toàn bộ phiên.',
        ],
      },
      {
        id: 'muc-3',
        heading: '3. Vòng đời đơn hàng & Hai mốc thời hạn 7 ngày',
        points: [
          'Các trạng thái chuẩn sau thanh toán: PAID (Đã thanh toán) → PACKING (Đang đóng gói) → DELIVERED (Đã giao — chờ khách xác nhận) → CONFIRMED (Hoàn tất).',
          'Mốc 7 ngày của Người bán: từ lúc thanh toán thành công, Người bán có tối đa 7 ngày để xác nhận đã giao (DELIVERED) hoặc từ chối; quá hạn đơn tự hủy và hoàn tiền cho khách.',
          'Mốc 7 ngày của Khách hàng: từ lúc đơn sang DELIVERED, Khách hàng có 7 ngày để bấm "Đã nhận hàng"; quá hạn hệ thống tự xác nhận CONFIRMED. Cảnh báo gửi khi còn ≤ 24 giờ.',
        ],
      },
      {
        id: 'muc-4',
        heading: '4. Quy định Hủy đơn hàng',
        points: [
          'Hủy trước khi thanh toán: khách hàng được hủy toàn bộ phiên AWAITING_PAYMENT khi chưa có giao dịch PENDING (không cần hoàn tiền).',
          'Hủy đơn sau khi đã thanh toán: khách chỉ tự hủy được từng đơn khi đơn còn ở trạng thái PAID (trước khi Người bán chuyển sang PACKING), cần chọn lý do (nếu chọn Khác phải nhập tối đa 500 ký tự).',
          'Người bán từ chối giao hàng: khi đơn ở PAID hoặc PACKING, Người bán có thể từ chối (bắt buộc nhập lý do ≤ 500 ký tự); đơn bị hủy và hoàn tiền cho khách.',
        ],
      },
      {
        id: 'muc-5',
        heading: '5. Chính sách Đổi trả sau khi giao hàng',
        points: [
          'Ở phiên bản hiện tại (MVP), nền tảng chưa hỗ trợ hủy đơn, đổi hàng hoặc trả hàng/hoàn tiền sau khi đơn đã sang DELIVERED hoặc CONFIRMED.',
          'Khách hàng chỉ được hoàn tiền khi đơn bị hủy ở giai đoạn PAID/PACKING hoặc thanh toán muộn sau khi phiên đã đóng.',
        ],
      },
    ],
  },
  {
    id: '05-hoan-tien-xu-ly-su-co',
    title: 'Hoàn tiền & Tự động thử lại',
    audience: 'PUBLIC',
    kind: 'policy',
    sections: [
      {
        id: 'muc-1',
        heading: '1. Các trường hợp được hoàn tiền',
        points: [
          'Hoàn tiền theo từng đơn (ORDER): khách hủy khi đơn ở PAID, Người bán từ chối ở PAID/PACKING, Người bán quá hạn 7 ngày không giao, hoặc sản phẩm/cửa hàng không đủ điều kiện lúc ghi nhận thu tiền.',
          'Hoàn tiền toàn bộ phiên (FULL_CHECKOUT): thanh toán thành công muộn sau khi phiên chờ thanh toán đã đóng (CLOSED).',
        ],
      },
      {
        id: 'muc-2',
        heading: '2. Cơ chế tự động thử lại khi hoàn tiền lỗi',
        points: [
          'Mỗi chu kỳ gồm 1 lần đầu tiên và tối đa 3 lần thử lại tự động nếu thất bại rõ ràng.',
          'Khoảng chờ giữa các lần thử lại lần lượt là 1 phút, 5 phút và 15 phút (tổng khoảng 21 phút).',
          'Nếu cổng thanh toán trả PENDING hoặc timeout, hệ thống tiếp tục tra cứu lại trạng thái mà không trừ vào 3 lượt thử lại.',
        ],
      },
      {
        id: 'muc-3',
        heading: '3. Khi hết 3 lần thử lại tự động (Khách hàng bấm thử lại)',
        points: [
          'Sau 1 lần đầu + 3 lần thử lại tự động vẫn lỗi, hệ thống gửi thông báo trong ứng dụng tới đúng Khách hàng chủ giao dịch.',
          'Chỉ chính Khách hàng đã thanh toán mới được bấm nút "Thử lại hoàn tiền" để mở chu kỳ mới (kể cả khi tài khoản đang ở trạng thái BANNED giới hạn). Admin và Seller không bấm thay được.',
        ],
      },
      {
        id: 'muc-4',
        heading: '4. Thời điểm xác nhận hoàn tiền thành công',
        points: [
          'Hệ thống chỉ ghi nhận đã hoàn tiền khi nhận xác nhận SUCCESS từ bộ xử lý thanh toán.',
          'Tiền hoàn luôn lấy từ khoản chờ quyết toán của chính đơn bị hủy, không trừ vào số dư khả dụng hoặc tiền đã rút của Người bán.',
        ],
      },
    ],
  },
  {
    id: '01-tai-khoan-bao-mat-dia-chi',
    title: 'Tài khoản, Bảo mật, Địa chỉ & Thông báo',
    audience: 'PUBLIC',
    kind: 'policy',
    sections: [
      {
        id: 'muc-1',
        heading: '1. Tài khoản độc lập theo từng vai trò',
        points: [
          'Mỗi email gắn với một tài khoản và một vai trò cố định (Khách hàng, Người bán hoặc Quản trị viên). Muốn vừa mua vừa bán cần 2 email riêng.',
          'Tài khoản đăng ký mật khẩu và tài khoản Google không tự gộp dù trùng email; khách đăng ký Google cần bổ sung SĐT trước khi đặt hàng.',
        ],
      },
      {
        id: 'muc-2',
        heading: '2. Mật khẩu, Quên mật khẩu & Phiên đăng nhập',
        points: [
          'Mật khẩu tối thiểu 8 ký tự, gồm ít nhất chữ hoa, chữ thường và chữ số.',
          'Liên kết đặt lại mật khẩu có hiệu lực 30 phút và chỉ dùng được 1 lần.',
          'Hệ thống không khóa tạm tài khoản khi nhập sai mật khẩu (chỉ giới hạn tần suất theo IP). Mỗi tài khoản chỉ duy trì 1 phiên đăng nhập hiện hành.',
        ],
      },
      {
        id: 'muc-3',
        heading: '3. Sổ địa chỉ giao hàng của Khách hàng',
        points: [
          'Mỗi Khách hàng lưu tối đa 3 địa chỉ giao hàng; xóa địa chỉ không ảnh hưởng tới địa chỉ đã lưu trong các đơn cũ.',
          'Địa giới hành chính gồm 2 cấp: Tỉnh/Thành phố và Phường/Xã/Đặc khu (không dùng cấp Quận/Huyện).',
        ],
      },
      {
        id: 'muc-4',
        heading: '4. Thông báo trong ứng dụng',
        points: [
          'Thông báo nghiệp vụ gửi trực tiếp trong ứng dụng (in-app), hiển thị tối đa 50 thông báo gần nhất và lưu giữ trong 30 ngày.',
          'Các thông báo tài chính mang nhãn "Giả lập — không phát sinh tiền thật".',
        ],
      },
      {
        id: 'muc-5',
        heading: '5. Tài khoản bị hạn chế hoặc Cấm sử dụng',
        points: [
          'Nếu còn đơn mở hoặc hoàn tiền/tài chính dở dang, tài khoản ở trạng thái BANNED giới hạn (chỉ xử lý nốt nghĩa vụ, không mua/bán mới).',
          'Khi mọi nghĩa vụ xong, tài khoản chuyển DISABLED; Quản trị viên có thể gỡ cấm trong 30 ngày.',
        ],
      },
    ],
  },
  {
    id: '02-tim-kiem-san-pham-danh-gia',
    title: 'Tìm kiếm, Sản phẩm, Tồn kho & Đánh giá',
    audience: 'PUBLIC',
    kind: 'policy',
    sections: [
      {
        id: 'muc-1',
        heading: '1. Danh mục ngành hàng trên sàn',
        points: [
          'Nền tảng hỗ trợ 10 ngành hàng cơ bản (Thời trang, Điện thoại & Phụ kiện, Máy tính & Thiết bị điện tử, Nhà cửa & Đời sống, Sắc đẹp, Sức khỏe, Mẹ & Bé, Thực phẩm & Đồ uống, Sách & Văn phòng phẩm, Thể thao & Ngoài trời).',
        ],
      },
      {
        id: 'muc-2',
        heading: '2. Quy tắc tìm kiếm & hiển thị kết quả',
        points: [
          'Tìm kiếm không phân biệt dấu tiếng Việt và chữ hoa/thường; lọc theo ngành hàng, khoảng giá, cửa hàng; mặc định 20 sản phẩm/trang.',
          'Chỉ sản phẩm đang mở bán từ cửa hàng đã duyệt và đang hoạt động hợp lệ mới hiển thị công khai.',
        ],
      },
      {
        id: 'muc-3',
        heading: '3. Tồn kho hiển thị, Sản phẩm hết hàng & Bán chạy',
        points: [
          'Tồn khả dụng = tồn thực tế trừ số lượng đang giữ cho các phiên chờ thanh toán. Khi còn ≤ 5 sản phẩm hiển thị cảnh báo sắp hết hàng.',
          'Sản phẩm hết hàng có thể vẫn hiển thị nhãn "Hết hàng" kèm gợi ý thay thế còn hàng; nút "Mua ngay" bị vô hiệu.',
          'Tiêu chí "Bán chạy": đạt trên 500 lượt bán thực tế (từ 501 trở lên).',
        ],
      },
      {
        id: 'muc-4',
        heading: '4. Quy định về Đánh giá sản phẩm',
        points: [
          'Chỉ Khách hàng có đơn đã hoàn tất (CONFIRMED) chứa sản phẩm đó mới được đánh giá 1 lần (1–5 sao, tối đa 1.000 ký tự, tối đa 5 tệp gồm tối đa 1 video), không chỉnh sửa sau khi gửi.',
        ],
      },
    ],
  },
  {
    id: '03-gio-hang-mua-ngay-dat-hang',
    title: 'Giỏ hàng, Mua ngay & Đặt hàng đa cửa hàng',
    audience: 'PUBLIC',
    kind: 'policy',
    sections: [
      {
        id: 'muc-1',
        heading: '1. Quy định Giỏ hàng',
        points: [
          'Mỗi giỏ hàng chứa tối đa 50 dòng sản phẩm khác nhau; mỗi dòng chọn từ 1 đến 99 đơn vị (thêm trùng sẽ cộng dồn tối đa 99).',
        ],
      },
      {
        id: 'muc-2',
        heading: '2. Chế độ "Mua ngay"',
        points: [
          'Đặt trực tiếp 1 sản phẩm (1–99 đơn vị, không vượt tồn khả dụng) mà không đọc, thêm mới hay thay đổi giỏ hàng hiện tại.',
        ],
      },
      {
        id: 'muc-3',
        heading: '3. Đặt hàng nhiều cửa hàng & Tách đơn',
        points: [
          'Khi đặt nhiều cửa hàng trong 1 lần thanh toán giỏ hàng, hệ thống tạo 1 phiên thanh toán chung nhưng tự động tách thành từng đơn hàng độc lập cho mỗi cửa hàng.',
          'Tại một thời điểm, mỗi Khách hàng chỉ giữ tối đa 1 phiên chờ thanh toán (AWAITING_PAYMENT).',
        ],
      },
      {
        id: 'muc-4',
        heading: '4. Giữ tồn kho, Cập nhật giá & Điều kiện đặt hàng',
        points: [
          'Giá sản phẩm được chốt theo thời điểm tạo đơn; tồn kho được giữ chỗ ngay khi tạo phiên chờ thanh toán và nhả lại nếu hủy/thất bại/hết hạn.',
          'Bắt buộc có số điện thoại liên hệ trong hồ sơ và chọn địa chỉ nhận hàng 2 cấp hợp lệ.',
        ],
      },
    ],
  },
  {
    id: '06-quy-dinh-nguoi-ban',
    title: 'Quy định dành cho Người bán, Hoa hồng & Rút tiền',
    audience: 'SELLER',
    kind: 'policy',
    sections: [
      {
        id: 'muc-1',
        heading: '1. Đăng ký cửa hàng & Mở bán',
        points: [
          'Tài khoản SELLER độc lập với CUSTOMER; tên cửa hàng không trùng với Seller đang PENDING hoặc APPROVED.',
          'Hồ sơ PENDING hoặc REJECTED chưa thể đăng nhập bán hàng; bị từ chối có thể xác minh email để nộp hồ sơ mới.',
        ],
      },
      {
        id: 'muc-2',
        heading: '2. Quy định đăng sản phẩm & quản lý tồn kho',
        points: [
          'Mô tả tối đa 5.000 ký tự; bắt buộc ít nhất 1 ảnh/video, tối đa 9 tệp (tối đa 2 video). Sản phẩm mới ở trạng thái HIDDEN tới khi khởi tạo tồn kho hợp lệ.',
          'Không được giảm tổng tồn nhỏ hơn số lượng đang giữ cho phiên chờ thanh toán. Sản phẩm bị Admin gỡ chỉ có thể được Admin khôi phục trong vòng 30 ngày.',
        ],
      },
      {
        id: 'muc-3',
        heading: '3. Hoa hồng nền tảng (5%)',
        points: [
          'Áp dụng mức hoa hồng chung 5% (500 bps) cho tất cả 10 ngành hàng và mọi Người bán, chụp cố định tại thời điểm khách checkout.',
          'Công thức trên tổng đơn G: Hoa hồng C = floor((G × 500 + 5000) / 10000); Tiền Seller nhận S = G - C.',
        ],
      },
      {
        id: 'muc-4',
        heading: '4. Quyết toán, Ví Người bán & Rút tiền (Mô phỏng)',
        points: [
          'Tiền bán hàng vào số dư chờ (pending) khi khách thanh toán và chỉ chuyển sang khả dụng (available) khi đơn đạt trạng thái CONFIRMED.',
          'Ngưỡng rút tối thiểu thông thường là 10.000 VND, không giới hạn số lần rút trong ngày, xử lý mô phỏng tức thời.',
          'Lệnh cấm tài khoản không đóng băng số dư khả dụng; Seller bị cấm có số dư khả dụng dương dưới 10.000 VND được phép rút toàn bộ một lần.',
        ],
      },
    ],
  },
  {
    id: 'faq-mua-hang-tai-khoan',
    title: 'FAQ: Tài khoản, Tìm kiếm & Giỏ hàng',
    audience: 'PUBLIC',
    kind: 'faq',
    sections: [
      { id: 'muc-1', heading: '1. Một tài khoản có thể vừa mua vừa bán không?', points: ['Không. Cần đăng ký 2 tài khoản độc lập bằng 2 email khác nhau.'] },
      { id: 'muc-2', heading: '2. Gộp tài khoản Google và mật khẩu cùng email?', points: ['Không tự động gộp; đăng nhập theo đúng phương thức đã tạo ban đầu.'] },
      { id: 'muc-3', heading: '3. Link đặt lại mật khẩu dùng được bao lâu?', points: ['Hiệu lực 30 phút, dùng 1 lần. Đổi/đặt lại mật khẩu sẽ thu hồi phiên hiện tại.'] },
      { id: 'muc-6', heading: '6. Số lượng địa chỉ tối đa & mô hình cấp hành chính?', points: ['Tối đa 3 địa chỉ, dùng mô hình 2 cấp (Tỉnh/Thành phố – Phường/Xã/Đặc khu).'] },
      { id: 'muc-7', heading: '7. Tìm kiếm không gõ dấu có ra kết quả không?', points: ['Có. Tìm kiếm chuẩn hóa không phân biệt dấu và chữ hoa/thường.'] },
      { id: 'muc-12', heading: '12. Giỏ hàng chứa tối đa bao nhiêu sản phẩm?', points: ['Tối đa 50 dòng sản phẩm khác nhau, mỗi dòng từ 1 đến 99 đơn vị.'] },
    ],
  },
  {
    id: 'faq-thanh-toan-hoan-tien',
    title: 'FAQ: Thanh toán, Giao nhận, Hủy đơn & Hoàn tiền',
    audience: 'PUBLIC',
    kind: 'faq',
    sections: [
      { id: 'muc-2', heading: '2. Thời hạn chờ thanh toán?', points: ['15 phút kể từ khi tạo phiên. Hết hạn phiên đóng và hoàn giữ chỗ kho.'] },
      { id: 'muc-3', heading: '3. Thanh toán muộn sau khi phiên 15 phút đã đóng?', points: ['Hệ thống tự động tạo yêu cầu hoàn tiền toàn bộ phiên.'] },
      { id: 'muc-5', heading: '5. Người bán xử lý đơn trong bao lâu?', points: ['Tối đa 7 ngày từ lúc thanh toán để giao hoặc từ chối; quá hạn tự hủy và hoàn tiền.'] },
      { id: 'muc-7', heading: '7. Khi nào được hủy đơn đã thanh toán?', points: ['Chỉ khi đơn còn ở trạng thái PAID (trước khi Người bán chuyển sang PACKING).'] },
      { id: 'muc-9', heading: '9. Hoàn tiền mất bao lâu & tự động thử lại?', points: ['1 lần đầu + tối đa 3 lần thử lại tự động sau 1 phút, 5 phút và 15 phút.'] },
      { id: 'muc-10', heading: '10. Hết 3 lần thử lại tự động vẫn lỗi?', points: ['Khách hàng chủ thanh toán bấm nút "Thử lại hoàn tiền" để mở chu kỳ mới.'] },
    ],
  },
  {
    id: 'faq-nguoi-ban',
    title: 'FAQ: Dành cho Người bán (Seller)',
    audience: 'SELLER',
    kind: 'faq',
    sections: [
      { id: 'muc-1', heading: '1. Seller PENDING/REJECTED có đăng nhập được không?', points: ['Không. Chỉ Seller đã APPROVED mới đăng nhập được vào Kênh Người Bán.'] },
      { id: 'muc-5', heading: '5. Sàn thu hoa hồng bao nhiêu?', points: ['5% (500 bps) đồng nhất cho tất cả 10 ngành hàng, chốt tại thời điểm checkout.'] },
      { id: 'muc-6', heading: '6. Khi nào tiền bán chuyển sang khả dụng?', points: ['Khi đơn hàng đạt trạng thái CONFIRMED (khách bấm đã nhận hoặc tự xác nhận sau 7 ngày).'] },
      { id: 'muc-8', heading: '8. Hạn mức rút tiền tối thiểu?', points: ['10.000 VND (mô phỏng tức thời), không giới hạn số lần rút trong ngày.'] },
    ],
  },
]

export function findPolicyDoc(docId?: string): PolicyDoc {
  return POLICY_DOCS.find((doc) => doc.id === docId) ?? POLICY_DOCS[0]
}
