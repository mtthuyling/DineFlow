import json, os
from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
ROOT=Path(os.environ.get('DINEFLOW_ROOT',Path(__file__).resolve().parents[3]))
OUT=ROOT/'docs/presentation'
SOURCE=Path(os.environ.get('DINEFLOW_SOURCE',ROOT/'.rebuild-check/latest-main'))
data=json.loads((OUT/'source/deck-content.json').read_text(encoding='utf-8'))
doc=Document(); sec=doc.sections[0]
sec.page_width=Inches(8.27);sec.page_height=Inches(11.69)
sec.top_margin=sec.bottom_margin=Inches(.8);sec.left_margin=sec.right_margin=Inches(.85)
for name in ['Normal','Title','Subtitle','Heading 1','Heading 2','Heading 3','Header','Footer','List Bullet','List Number']:
 s=doc.styles[name];s.font.name='Arial';s.font.color.rgb=RGBColor.from_string('3D2C1E')
 for key in ['ascii','hAnsi','eastAsia','cs']:s.element.get_or_add_rPr().get_or_add_rFonts().set(qn('w:'+key),'Arial')
 for key in ['asciiTheme','hAnsiTheme','eastAsiaTheme','cstheme']:s.element.get_or_add_rPr().get_or_add_rFonts().attrib.pop(qn('w:'+key),None)
doc.styles['Normal'].font.size=Pt(11)
doc.styles['Normal'].paragraph_format.line_spacing=1.12
doc.styles['Normal'].paragraph_format.space_after=Pt(6)
for name,size in [('Title',25),('Heading 1',17),('Heading 2',13),('Heading 3',11.5)]:
 doc.styles[name].font.size=Pt(size);doc.styles[name].font.bold=True
 doc.styles[name].paragraph_format.keep_with_next=True
 doc.styles[name].paragraph_format.space_before=Pt(12)
for border in doc.styles['Title'].element.xpath('./w:pPr/w:pBdr'):border.getparent().remove(border)
header=sec.header.paragraphs[0];header.text='DineFlow   Kịch bản thuyết trình';header.runs[0].font.size=Pt(9)
footer=sec.footer.paragraphs[0];footer.text='Main 3fa863f, 02/12/2026'
tab=OxmlElement('w:ptab')
for k,v in [('alignment','right'),('relativeTo','margin'),('leader','none')]:tab.set(qn('w:'+k),v)
footer.add_run()._r.append(tab);fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');footer._p.append(fld)
def p(text,style=None):return doc.add_paragraph(text,style)
def source_link(paragraph,label,url):
 rel=paragraph.part.relate_to(url,'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',is_external=True)
 link=OxmlElement('w:hyperlink');link.set(qn('r:id'),rel);run=OxmlElement('w:r');pr=OxmlElement('w:rPr');color=OxmlElement('w:color');color.set(qn('w:val'),'C57E42');pr.append(color);size=OxmlElement('w:sz');size.set(qn('w:val'),'18');pr.append(size);run.append(pr);t=OxmlElement('w:t');t.text=label;run.append(t);link.append(run);paragraph._p.append(link)
def table(rows,widths=None):
 t=doc.add_table(rows=1,cols=len(rows[0]));t.style='Table Grid'
 borders=OxmlElement('w:tblBorders')
 for side in ['top','left','bottom','right','insideH','insideV']:
  edge=OxmlElement('w:'+side)
  for key,value in [('val','single'),('sz','4'),('color','D8E0D2')]:edge.set(qn('w:'+key),value)
  borders.append(edge)
 t._tbl.tblPr.append(borders)
 for i,row in enumerate(rows):
  cells=t.rows[0].cells if i==0 else t.add_row().cells
  for j,value in enumerate(row):
   cells[j].text=str(value)
   for para in cells[j].paragraphs:
    for r in para.runs:r.font.name='Arial';r.font.size=Pt(10);r.font.color.rgb=RGBColor.from_string('3D2C1E');r.font.bold=i==0
   if widths:cells[j].width=Inches(widths[j])
   shade=OxmlElement('w:shd');shade.set(qn('w:fill'),'A8BBA3' if i==0 else 'FCF9EA' if i%2 else 'FFFFFF');cells[j]._tc.get_or_add_tcPr().append(shade)
  trpr=t.rows[i]._tr.get_or_add_trPr();avoid=OxmlElement('w:cantSplit');trpr.append(avoid)
 t.rows[0]._tr.get_or_add_trPr().append(OxmlElement('w:tblHeader'))
 return t
doc.add_heading('DineFlow',0);p('Kịch bản giới thiệu sản phẩm và trao đổi kỹ thuật','Subtitle')
p('Bộ slide chính: 32 trang giới thiệu và 11 phụ lục. Portfolio: 10 trang tiếng Anh. Notes dưới đây dùng tiếng Việt để người trình bày nói tự nhiên, không đọc lại danh sách trên màn hình.')
p('Nguồn nội dung là main 3fa863f. Ảnh chụp component React trong môi trường local với dữ liệu demo và fixture danh tính/API. Không thao tác tài khoản, đơn hàng, ngân hàng hoặc database production để tạo tài liệu.')
doc.add_heading('Chọn tuyến trình bày',1)
routes=[('Product Pitch','3–5 phút',[1,2,3,7,16,21,29,32],'Khoảng 3 phút 50 giây, có thể thêm 30 giây hỏi đáp.'),('Product Showcase','10–15 phút',[1,2,3,5,6,7,8,9,10,13,16,19,21,22,25,28,29,31,32],'Khoảng 12 phút nội dung và 1–2 phút demo local.'),('Technical Presentation','20–30 phút',[1,3,21,25,26,27,28,30,34,35,36,37,38,39,40,41,42,43,31,32],'Khoảng 20 phút nội dung, 3 phút demo và 2–5 phút trao đổi.')]
table([['Phiên bản','Thời lượng','Mạch trình bày']]+[[a,b,c]for a,b,_,c in routes],[1.6,1.1,3.7])
p('Số slide bên dưới tính cả bìa. Dùng Presenter View để xem notes. Có thể tạo Custom Slide Show theo từng tuyến thay vì xóa các slide không trình bày.')
doc.add_heading('Nguyên tắc demo',1)
for x in ['Dùng môi trường demo riêng. Không xác nhận thanh toán hay cấp quyền trên production khi đang trình chiếu.','Chuẩn bị sẵn tab Web demo và bộ ảnh local. Nếu API không hoạt động, dùng ảnh minh họa rồi nói rõ giới hạn.','VietQR là hỗ trợ chuyển khoản. Không nói hệ thống đã có xác nhận tiền vào ngân hàng tự động.','Quyền hỗ trợ theo chi nhánh đã có source. Tự hết hạn theo ca chưa có trong snapshot main.','Mobile Web trong ảnh không chứng minh APK/iOS đã phát hành.']:p(x,'List Bullet')
doc.add_page_break();doc.add_heading('1. Product Pitch, 3–5 phút',1)
pitch=[
(1,20,'DineFlow là dự án của nhóm chúng tôi dành cho hành trình phục vụ tại nhà hàng. Khách, nhân viên phục vụ, bếp và người quản lý có các không gian làm việc phù hợp, cùng trao đổi quanh bàn và đơn hàng.'),
(2,30,'Trong một ca đông khách, vấn đề thường xuất hiện ở các lần bàn giao: khách đổi món, phục vụ truyền thông tin xuống bếp, rồi mọi người phải hỏi lại tiến độ. Khi thiếu người, việc mượn tài khoản để làm thay cũng gây bất tiện. Đây là những tình huống mà nhóm lấy làm đầu vào thiết kế.'),
(3,25,'DineFlow tổ chức một vòng công việc từ chọn món, tiếp nhận, chế biến, phục vụ đến thanh toán. Trạng thái đơn giúp mỗi bên biết công việc đang ở bước nào. Giá trị hướng tới là giảm thông tin rời rạc và giúp việc phối hợp rõ ràng hơn.'),
(7,30,'Ở phía thực khách, giao diện ưu tiên điện thoại. Khách tìm món theo danh mục, khoảng giá, chọn tùy chọn rồi kiểm tra giỏ. QR cung cấp ngữ cảnh chi nhánh và bàn. Các ảnh đang xem lấy từ component thật của ứng dụng, chạy với dữ liệu demo cô lập.'),
(16,35,'Ở phía bếp, mỗi phiếu hiển thị bàn, số lượng và ghi chú. Bếp cập nhật món đang làm và món hoàn thành. Phục vụ theo dõi cùng luồng trạng thái để mang món ra. Âm thanh và các yêu cầu tại bàn hỗ trợ nhân viên chú ý đúng công việc.'),
(21,45,'Một điểm đáng chú ý là quyền hỗ trợ theo chi nhánh. Khi một nhân viên bếp nghỉ, Admin có thể bổ sung Kitchen cho một nhân viên Phục vụ. Nhân viên dùng cùng danh tính để làm hai công việc, còn quyền chính được giữ lại. Phần cấp quyền có UI và API trong source. Tự hết hạn theo ca là bước tiếp theo, chưa phải khả năng đã hoàn thành.'),
(29,25,'Với chủ nhà hàng, giá trị cần đánh giá là khả năng nhìn rõ công việc và phân công linh hoạt. Nhóm chưa có số liệu thực nghiệm để công bố tăng doanh thu hay giảm thời gian theo phần trăm. Cách phù hợp là chọn một quy trình nhỏ để nghiệm thu và đo lường.'),
(32,20,'Anh chị có thể quét mã để khám phá Web demo. Chúng tôi sẵn sàng trình bày sâu hơn về trải nghiệm tại bàn hoặc thiết kế kỹ thuật. Cảm ơn anh chị, và xin mời lựa chọn một tình huống cụ thể để cùng trao đổi.')]
for n,seconds,speech in pitch:
 doc.add_heading(f'Slide {n:02d}, khoảng {seconds} giây',2);p(speech)
doc.add_page_break();doc.add_heading('2. Product Showcase, 10–15 phút',1)
p('Tuyến slide: '+', '.join(map(str,routes[1][2]))+'. Mỗi phần dùng lời dẫn tương ứng ở mục Notes chi tiết. Bỏ phụ lục khi giới thiệu cho chủ nhà hàng.')
table([['Chặng','Slide','Thời gian dự kiến','Câu dẫn'],['Bối cảnh và sản phẩm','1, 2, 3, 5','2 phút','Hãy theo một bàn ăn thay vì bắt đầu bằng công nghệ.'],['Trải nghiệm khách','6, 7, 8, 9, 10','3 phút','Từ QR, khách có thể khám phá món và theo dõi trạng thái.'],['Vận hành','13, 16, 19','2 phút','Đơn xuất hiện ở phục vụ, bếp và tổng quan quản trị.'],['Phân quyền','21, 22','2 phút','Nếu thiếu người, cùng tài khoản có thể nhận thêm công việc.'],['Nền tảng và giá trị','25, 28, 29, 31, 32','3 phút','Giới thiệu kiến trúc đang có, điều cần nghiệm thu và hướng tiếp theo.']],[1.25,.95,1.1,3.1])
doc.add_heading('Đoạn demo local, 1–2 phút',2)
for x in ['Mở thực đơn trên điện thoại giả lập, chọn một món và xem tùy chọn/giỏ. Không gửi đơn thật.','Chuyển sang ảnh KDS và đối chiếu bàn, ghi chú, trạng thái.','Mở ảnh hộp quyền hỗ trợ, chỉ ra vai trò chính và checkbox bổ sung. Giải thích rằng ảnh không thực hiện cấp quyền production.','Nếu được phép chạy demo hoàn chỉnh trong môi trường riêng, thay các ảnh bằng cùng thao tác trên dataset demo.']:p(x,'List Number')
p('Câu chuyển vào công nghệ: “Các giao diện vừa xem là phần người dùng nhìn thấy. Để hiểu giới hạn hiện tại, chúng ta cần phân biệt đường dữ liệu Web và API nhân sự.”')
doc.add_heading('Khi nhận câu hỏi',2)
p('Nếu được hỏi về hiệu quả kinh doanh, nói đây là lợi ích kỳ vọng và đề xuất cách đo trong pilot. Nếu được hỏi về API/native, chỉ công bố điều đã có bằng chứng; không dùng CI đạt thay cho kiểm thử production.')
doc.add_page_break();doc.add_heading('3. Technical Presentation, 20–30 phút',1)
p('Tuyến slide: '+', '.join(map(str,routes[2][2]))+'. Dành khoảng một phút cho mỗi slide kỹ thuật và giữ 5–8 phút cho demo, câu hỏi và chuyển phần.')
table([['Chặng','Slide','Trọng tâm'],['Bài toán và RBAC','1, 3, 21','Vì sao cần hỗ trợ nhiều workspace theo chi nhánh'],['Kiến trúc và dữ liệu','25, 26, 27, 28, 30','Hai đường Web/Firestore và Laravel/MySQL, nguồn bằng chứng'],['Mô hình quyền','34, 35, 36','Role đang hoạt động, branch scope, hồ sơ theo UID'],['Trình tự nghiệp vụ','37, 38, 39, 40','Participant, idempotency, payment và cấp quyền'],['Triển khai và hoàn thiện','41, 42, 43, 31, 32','API có source khác API online đã nghiệm thu']],[1.35,1.25,3.8])
doc.add_heading('Tình huống trao đổi kỹ thuật',2)
for x in ['Phân biệt authentication với authorization. Một email hoặc nút workspace không được tự cấp quyền.','Khi thu hồi quyền, backend từ chối thao tác nào và Web/Firestore cập nhật ở đâu? Chỉ ra phần còn cần thống nhất.','Vì sao idempotency phải gắn với request/transaction? Mô tả tình huống mất phản hồi nhưng server đã tạo đơn.','Giải thích expected_roles để phát hiện hai Admin chỉnh quyền cùng lúc.','Phân biệt xác nhận giao diện thanh toán với dữ liệu tiền thực tế đã được ngân hàng xác nhận.','Nêu kế hoạch rollout tương thích dữ liệu cũ và kiểm thử tài khoản thật trước khi chuyển nguồn quyền.']:p(x,'List Bullet')
p('Câu chuyển về sản phẩm: “Những chi tiết này bảo vệ cách ứng dụng hoạt động khi có nhiều người dùng và nhiều điểm bàn giao. Giá trị cuối cùng vẫn là một quy trình phục vụ dễ theo dõi.”')
doc.add_page_break();doc.add_heading('4. Notes chi tiết của bộ sản phẩm',1)
p('Các đoạn dưới đây tương ứng notes native trong PowerPoint. Khi thuyết trình, dùng nội dung phù hợp đối tượng và chuyển sang slide kế tiếp theo câu dẫn, không đọc lại toàn bộ chữ trên slide.')
for i,slide in enumerate(data['productSlides']):
 doc.add_heading(f'{i+1:02d}. {slide["title"]}',2);note=p(slide['notes']);note.paragraph_format.keep_with_next=True
 if i+1<len(data['productSlides']):
  next_title=data['productSlides'][i+1]['title'].replace('Phụ lục: ','')
  transition=p('Chuyển tiếp: Tiếp theo, chúng ta xem '+next_title[0].lower()+next_title[1:]+'.');transition.runs[0].italic=True;transition.paragraph_format.keep_with_next=True
 if slide['sources']:
  source=slide['sources'][0];line=p('Nguồn chính: ')
  kind='tree' if (SOURCE/source).is_dir() else 'blob'
  url=source if source.startswith('http') else source.removeprefix('docs/presentation/') if source.startswith('docs/presentation/') else f'https://github.com/mtthuyling/DineFlow/{kind}/{data["sourceCommit"]}/{source}'
  source_link(line,source,url)
doc.add_page_break();doc.add_heading('5. Notes cho portfolio tiếng Anh',1)
p('Body slide dùng tiếng Anh, lời dẫn dưới đây bằng tiếng Việt. Khi ứng tuyển, chuyển lời dẫn sang ngôn ngữ buổi phỏng vấn và luôn phân biệt đóng góp cá nhân với thành quả chung.')
for i,slide in enumerate(data['portfolioSlides']):doc.add_heading(f'{i+1:02d}. {slide["title"]}',2);p(slide['notes'])
doc.add_heading('Trước khi đưa vào CV',1)
p('Đối chiếu các commit 18b75aa, 203cebf, 12d9334, 4d1dfb3 và 6ae31d1. Chỉ nhận các phần có bằng chứng trong lịch sử tác giả. Không công bố mã nguồn hoặc dữ liệu riêng của nhóm khi chưa có phép. Không dùng số liệu người dùng, doanh thu hay hiệu quả không được đo lường.')
doc.core_properties.title='DineFlow — Kịch bản và Speaker Notes'
doc.core_properties.author='DineFlow team'
doc.core_properties.subject='Product Pitch, Product Showcase, Technical Presentation'
doc.save(OUT/'DineFlow_Speaker_Notes.docx')
print('Speaker notes created')
