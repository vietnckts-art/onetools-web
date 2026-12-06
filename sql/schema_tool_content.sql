-- =====================================================================
-- MỚI (2026-12-06): nội dung chi tiết cho từng công cụ trên trang /videos (SEO)
-- Chạy file này 1 lần trong Supabase → SQL Editor TRƯỚC khi merge bản web có trang /videos mới.
--
-- content_vi / content_en: nội dung hướng dẫn dài, hiện trong phần "Xem chi tiết" của từng công cụ
-- trên trang /videos và /en/videos. Định dạng đơn giản:
--   • Mỗi đoạn cách nhau 1 dòng trống.
--   • Dòng bắt đầu bằng "• " hoặc "- " sẽ thành gạch đầu dòng.
-- Sửa nội dung sau này trong /admin → Video hướng dẫn → Sửa.
-- Nội dung bên dưới soạn từ mô tả song ngữ trên YouTube của từng video (2026-12-06).
-- =====================================================================

alter table public.tool_videos
  add column if not exists content_vi text not null default '',
  add column if not exists content_en text not null default '';

-- 00 · OneTools for Revit
update public.tool_videos set
content_vi = $$Giữa vô vàn Add-in dành cho Revit trên thị trường, có bao nhiêu công cụ thực sự giải quyết được vấn đề mà người dùng đang gặp phải? Và có bao nhiêu công cụ đủ đáng tin cậy để bạn sử dụng trong những dự án thực tế?

Tại OneTools, chúng tôi tin rằng một công cụ tốt phải giải quyết triệt để vấn đề, đơn giản hóa thao tác và mang lại hiệu quả thực sự. Đó cũng chính là triết lý mà chúng tôi theo đuổi trong quá trình phát triển OneTools:

• Đơn giản và dễ sử dụng: tối ưu quy trình thao tác, loại bỏ những bước thực hiện rườm rà, giúp người dùng tập trung vào công việc chuyên môn.
• Giải quyết đúng vấn đề: mỗi công cụ được phát triển từ những nhu cầu thực tế trong quá trình thiết kế, dựng hình và triển khai hồ sơ. Chúng tôi không chạy theo số lượng tính năng, mà tập trung vào giá trị sử dụng thực sự.
• Hiệu quả và đáng tin cậy: các công cụ đều trải qua quá trình kiểm thử và ứng dụng trên các dự án thực tế, được hoàn thiện để đáp ứng những yêu cầu khắt khe của công việc.
• Quản lý BIM chuyên nghiệp: hỗ trợ kiểm soát và quản lý thông tin mô hình một cách khoa học, hướng tới sự đồng bộ với các tiêu chuẩn BIM quốc tế.$$,
content_en = $$Among the countless Revit add-ins available on the market, how many truly solve the problems users face every day? And how many are reliable enough to be trusted on real-world projects?

At OneTools, we believe that a good tool should solve problems completely, simplify workflows, and deliver real results. This is the philosophy that drives everything we do:

• Simple and easy to use: we streamline workflows and eliminate unnecessary steps, so you can focus on what really matters – your professional work.
• Solving real problems: every tool is developed from practical needs in design, modeling and documentation workflows. Rather than chasing the number of features, we focus on delivering genuine value.
• Efficient and reliable: every tool goes through rigorous testing and real-world project use, so it meets the demanding requirements of professional workflows.
• Professional BIM information management: solutions that help you systematically control and manage BIM model information, aligned with international BIM standards.$$
where id = '4dcb14b3-b0e8-4502-aa3c-33fbd7b069b7';

-- 01 · Quick 3D View
update public.tool_videos set
content_vi = $$Bộ công cụ Quick 3D thuộc add-in OneTools giúp trích xuất và kiểm tra View 3D nhanh chóng, trực quan trong Autodesk Revit.

Các công cụ trong Quick 3D:
• 3D Selection Area: tạo View 3D theo vùng quét chuột, hỗ trợ chọn View Template, đặt tên và tùy chỉnh vùng hiển thị.
• 3D By Level: tạo View 3D theo từng tầng hoặc chọn nhanh tầng hiện tại.
• 3D Entire Model: tạo View 3D bao quát toàn bộ công trình chỉ với 1 click.
• 3D Selection Box: tạo View 3D cô lập riêng cho các đối tượng đang được chọn.$$,
content_en = $$The Quick 3D toolset in the OneTools add-in streamlines 3D navigation and model inspection in Autodesk Revit.

Tools in Quick 3D:
• 3D Selection Area: create a 3D view from a dragged area, with a chosen View Template, custom naming and view bounds.
• 3D By Level: instantly generate 3D views level by level, or isolate the current active level.
• 3D Entire Model: create a full 3D view of the entire building model in one click.
• 3D Selection Box: isolate only the selected elements into a dedicated 3D view.$$
where id = '3c785e81-2741-4440-8afc-adc547890f25';

-- 02 · LOD Check
update public.tool_videos set
content_vi = $$Kiểm tra và chấm điểm % đạt chuẩn LOD/LOIN của mô hình Autodesk Revit theo từng giai đoạn dự án, rồi đề xuất phương án cải thiện điểm số.

• Bộ tiêu chí: ISO 19650, Quyết định 1986/QĐ-BXD, BIMForum hoặc quy tắc riêng của bạn.
• Chấm điểm theo từng giai đoạn dự án và từng bộ môn của mô hình.
• Chỉ ra các đối tượng chưa đạt và đề xuất cách cải thiện để nâng điểm.$$,
content_en = $$Audit and score the LOD/LOIN compliance percentage of an Autodesk Revit model by project stage, and get proposed actions to improve the score.

• Rule sets: ISO 19650, Vietnam's Decision 1986/QĐ-BXD, BIMForum, or your own custom rules.
• Scores by project stage and by the model's discipline.
• Points out non-compliant elements and proposes how to raise the score.$$
where id = '91c59505-fb24-4283-bc34-31723030c613';

-- 03 · Space & Room Layout
update public.tool_videos set
content_vi = $$Tự động hóa triển khai bản vẽ chi tiết phòng và không gian kỹ thuật trong Autodesk Revit cùng công cụ Space & Room Layout thuộc add-in OneTools.

• Trích xuất mặt bằng, mặt đứng, mặt cắt cho từng phòng / không gian.
• Tự động dàn trang các view lên bản vẽ chỉ với vài nhấp chuột.
• Phù hợp cho bản vẽ chi tiết phòng kiến trúc và phòng kỹ thuật MEP.$$,
content_en = $$Automate detailed room and MEP space drawings in Autodesk Revit with Space & Room Layout from OneTools.

• Extract floor plans, elevations and sections for each room or space.
• Automatically lay the views out on sheets in just a few clicks.
• Suited to architectural room details and MEP technical rooms.$$
where id = '99cb305c-7c3d-473e-894b-e09fa0aff98b';

-- 04 · Stair & Core Layout
update public.tool_videos set
content_vi = $$Tự động hóa triển khai bản vẽ chi tiết thang bộ và lõi thang máy trong Autodesk Revit cùng công cụ Stair & Core Layout thuộc add-in OneTools.

• Trích xuất mặt bằng và mặt cắt thang bộ, lõi thang máy.
• Tự động dàn trang lên khung tên chỉ với vài nhấp chuột.$$,
content_en = $$Automate detailed drawings for staircases and elevator cores in Autodesk Revit with Stair & Core Layout from OneTools.

• Generate 2D plans and sections of stairs and elevator cores.
• Automatically arrange them onto title block sheets in a few clicks.$$
where id = 'f2dd190b-7a1b-482c-9ab6-f60d7b3dc075';

-- 05 · Grid&Level CadToBIM
update public.tool_videos set
content_vi = $$Tạo nhanh Grid (trục) và Level (cao độ) trong Autodesk Revit trực tiếp từ bản vẽ CAD link, bằng công cụ Grid & Level CadToBIM thuộc bộ add-in OneTools — không phải vẽ lại thủ công từng trục, từng cao độ.$$,
content_en = $$Automatically create Grids and Levels in Autodesk Revit from a linked CAD drawing with the Grid & Level CadToBIM tool in the OneTools add-in — no more redrawing each grid and level by hand.$$
where id = 'e9708db4-2163-4c3c-b5c5-7e6a2813c2ba';

-- 06 · CAD Detail to Revit
update public.tool_videos set
content_vi = $$Chuyển đổi nhanh các chi tiết 2D AutoCAD sang đối tượng Revit nguyên bản cùng công cụ CAD Detail to Revit thuộc bộ OneTools.

• Detail Lines
• Filled Region
• Text
• Dimension$$,
content_en = $$Effortlessly convert 2D AutoCAD detail drawings into native Revit elements with CAD Detail to Revit by OneTools.

• Detail Lines
• Filled Regions
• Text
• Dimensions$$
where id = '5d0346fe-8cd7-4d9e-b35c-93f1e5bca2de';

-- 07 · Renumber Piles
update public.tool_videos set
content_vi = $$Tự động đánh lại số hiệu cọc móng trong Autodesk Revit nhanh chóng cùng công cụ Renumber Piles.

• Cho phép điều chỉnh cục bộ số hiệu cọc mà không làm thay đổi toàn bộ thứ tự đã đánh số.
• Chuẩn hóa hệ thống ký hiệu cọc, hạn chế tối đa sai sót thủ công.$$,
content_en = $$Quickly renumber foundation piles in Autodesk Revit with the Renumber Piles tool.

• Adjust pile numbers locally without altering the entire existing numbering sequence.
• Standardize pile numbering and minimize manual errors.$$
where id = 'c9ab353c-9b82-4be3-b158-4292b15416bd';

-- 08 · Multi-Dim Columns
update public.tool_videos set
content_vi = $$Tự động Dim kích thước định vị hàng loạt cột và vách kết cấu trong Autodesk Revit cùng công cụ Multi-Dim Columns thuộc bộ Auto Dim Pro của OneTools.

• Sắp xếp vị trí các đường dim hợp lý, chủ động loại bỏ sự chồng chéo.
• Tránh lặp lại thông tin dư thừa trên bản vẽ.
• Tiết kiệm tối đa thời gian vẽ và đảm bảo độ chính xác.$$,
content_en = $$Batch-generate location dimensions for structural columns and walls in Autodesk Revit with Multi-Dim Columns from OneTools Auto Dim Pro.

• Intelligently arranges dimension line placement to eliminate overlaps.
• Prevents redundant information on the drawing.
• Maximizes drafting speed while keeping full accuracy.$$
where id = '85a29c1a-3115-4dfd-a46b-f9e7c2c53a70';

-- 09 · Align Viewport
update public.tool_videos set
content_vi = $$Tự động căn chỉnh vị trí các viewport trên nhiều Sheet bản vẽ cùng lúc, để các bản vẽ cùng loại thẳng hàng tuyệt đối.

• Đối với các bản vẽ có nhiều viewport, công cụ cho phép tùy chọn từng loại view cần căn chỉnh.$$,
content_en = $$Automatically align viewports across multiple drawing sheets at once, so similar drawings line up exactly.

• On sheets with several viewports, choose which view types to align.$$
where id = '6708af86-6597-4250-9ffb-22c73cfae015';

-- 10 · Excel Link
update public.tool_videos set
content_vi = $$Link file Excel vào Revit và giữ nguyên định dạng gốc của bảng tính (phông chữ, màu sắc, đường viền, gộp ô), cùng công cụ Excel Link thuộc bộ OneTools.$$,
content_en = $$Link Excel files into Revit while preserving the spreadsheet's original formatting (fonts, colors, borders, merged cells) with the Excel Link tool from OneTools.$$
where id = '73d2b0a3-3f3f-4ed3-9ba6-be3aa05b5dd9';

-- 11 · Multi-Dim Piles
update public.tool_videos set
content_vi = $$Tự động Dim kích thước định vị hàng loạt cọc móng kết cấu trong Autodesk Revit cùng công cụ Multi-Dim Piles thuộc bộ Auto Dim Pro của OneTools.

• Dim định vị chính xác cho hàng trăm cọc chỉ trong vài giây.
• Giúp chuẩn hóa bản vẽ móng nhanh chóng và chính xác.$$,
content_en = $$Streamline foundation detailing in Autodesk Revit with Multi-Dim Piles from OneTools Auto Dim Pro.

• Generate precise location dimensions for hundreds of structural piles in seconds.
• Standardize foundation drawings quickly and accurately.$$
where id = '94dff38e-acb5-4168-9d40-09c8fc8261da';

-- 12 · DWG&PDF Export
update public.tool_videos set
content_vi = $$Tự động hóa hoàn toàn quy trình xuất đồng thời bản vẽ PDF và CAD (DWG) hàng loạt trong Autodesk Revit cùng công cụ DWG & PDF Export thuộc bộ OneTools.

• Thiết lập in được cấu hình sẵn cho bản vẽ sắc nét, sẵn sàng phát hành.
• Chỉ cần một cú nhấp chuột để xuất toàn bộ.$$,
content_en = $$Automate batch PDF and DWG exports simultaneously in Autodesk Revit with DWG & PDF Export from OneTools.

• Print settings come pre-configured for crisp, publication-ready drawings.
• A single click exports everything.$$
where id = 'efc59a81-86f1-418e-ae0c-b55ecc472bb4';

-- 14 · Excel Export
update public.tool_videos set
content_vi = $$Xuất và cập nhật hàng loạt các bảng thống kê (Schedules) từ Autodesk Revit sang Excel cùng công cụ Excel Export thuộc bộ OneTools.

• Giữ nguyên định dạng gốc: màu sắc, phông chữ, đường viền, gộp ô…
• Cập nhật lại file Excel khi bảng thống kê trong Revit thay đổi.$$,
content_en = $$Batch export and update Autodesk Revit schedules to Excel with Excel Export by OneTools.

• Preserves native formatting: styles, colors, borders, merged cells and layout.
• Update the Excel file again when the Revit schedule changes.$$
where id = '5055a813-171e-4a91-adf0-11b22f7199d0';

-- 15 · Grid&Level 2D/3D
update public.tool_videos set
content_vi = $$Chuyển đổi nhanh trạng thái 2D/3D (extents) cho hệ thống Grid (trục) và Level (cao độ) trong Autodesk Revit bằng công cụ Grid & Level 2D/3D thuộc bộ add-in OneTools — không phải bấm chọn từng đầu trục.$$,
content_en = $$Quickly toggle the 2D/3D extents of Grids and Levels in Autodesk Revit with the Grid & Level 2D/3D tool in the OneTools add-in — no more clicking each grid end one by one.$$
where id = '241fa287-1768-4793-911a-8039ea4f6db5';

-- 16 · Auto Room Finishes
update public.tool_videos set
content_vi = $$Tự động hóa tạo trọn bộ lớp hoàn thiện kiến trúc theo phòng trong Autodesk Revit cùng bộ công cụ Auto Room Finishes & Pick Finish Wall thuộc OneTools.

• Sàn hoàn thiện
• Trần
• Tường ốp
• Phào chân tường$$,
content_en = $$Automate complete architectural room finishes in Autodesk Revit with Auto Room Finishes & Pick Finish Wall by OneTools.

• Floor finishes
• Ceilings
• Wall claddings
• Baseboards$$
where id = '2e0a75db-119c-47a0-935a-c1c863241488';

-- 17 · Multi-Dim Grid & Level
update public.tool_videos set
content_vi = $$Dim tự động các hệ trục Grid và cao độ Level trong Autodesk Revit cùng công cụ Multi-Dim Grid & Level thuộc bộ Auto Dim Pro của OneTools — thay cho việc ghi kích thước thủ công từng trục.$$,
content_en = $$Automate Grid and Level dimensioning in Autodesk Revit with Multi-Dim Grid & Level from OneTools Auto Dim Pro — instead of dimensioning each grid by hand.$$
where id = '86084452-7e31-4599-8508-bac1890f53f9';

-- 18 · Grid&Level Bubble
update public.tool_videos set
content_vi = $$Bật/tắt nhanh bong bóng (bubble) đầu trục Grid và cao độ Level trong Autodesk Revit bằng công cụ Grid & Level Bubble thuộc bộ add-in OneTools.$$,
content_en = $$Quickly toggle Grid and Level bubbles in Autodesk Revit with the Grid & Level Bubble tool in the OneTools add-in.$$
where id = 'd88aff74-f3d1-4d7d-8264-f0f2b7e9644c';

-- 19 · Highlight 2D / RVT Link / Worksets
update public.tool_videos set
content_vi = $$Bộ công cụ tô màu giúp kiểm soát hiển thị trực quan và tăng độ chuẩn xác khi dựng hình trong Autodesk Revit.

• Highlight 2D: tô màu các đối tượng Detail 2D.
• Highlight RVT Link: tô màu theo từng file Revit link.
• Highlight Worksets: tô màu theo từng Workset.$$,
content_en = $$A highlighting toolset that streamlines visual management and modeling accuracy in Autodesk Revit.

• Highlight 2D: highlights 2D detail elements.
• Highlight RVT Link: highlights each linked Revit file.
• Highlight Worksets: highlights elements by workset.$$
where id = 'a83f6e70-22ae-4b01-af55-87dc24ea197b';

-- 20 · Image Export
update public.tool_videos set
content_vi = $$Xuất nhanh bản vẽ và view trong Autodesk Revit sang định dạng file ảnh cùng công cụ Image Export thuộc bộ OneTools — tiện cho báo cáo, thuyết trình và trao đổi với khách hàng.$$,
content_en = $$Quickly export Autodesk Revit sheets and views to image files with Image Export from OneTools — handy for reports, presentations and sharing with clients.$$
where id = '8e2e67d1-d204-4a8b-9ebf-fc3a504c2dff';

-- 21 · Pick Finish Wall
update public.tool_videos set
content_vi = $$Tạo nhanh lớp tường hoàn thiện và lớp ốp tường dựa trên bề mặt có sẵn trong Autodesk Revit cùng công cụ Pick Finish Wall thuộc OneTools.$$,
content_en = $$Quickly create wall finish layers and cladding from existing surfaces in Autodesk Revit with Pick Finish Wall by OneTools.$$
where id = '855f3058-e975-4d3c-90c4-862ba59bb84d';
