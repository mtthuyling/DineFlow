"""Read-only package checks. Run after native-review.ps1 and visual review."""
import hashlib, json, os, re, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
from pypdf import PdfReader

ROOT=Path(os.environ.get('DINEFLOW_ROOT',Path(__file__).resolve().parents[3]))
OUT=ROOT/'docs/presentation'
SOURCE=Path(os.environ.get('DINEFLOW_SOURCE',ROOT/'.rebuild-check/latest-main'))
DATA=json.loads((OUT/'source/deck-content.json').read_text(encoding='utf-8'))
NS={'a':'http://schemas.openxmlformats.org/drawingml/2006/main'}
report={'sourceCommit':DATA['sourceCommit'],'decks':[]}
for base,key in [('DineFlow_Product_Showcase','productSlides'),('DineFlow_Technical_Portfolio_EN','portfolioSlides')]:
    pptx=OUT/(base+'.pptx')
    with zipfile.ZipFile(pptx) as archive:
        slide_files=[n for n in archive.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml',n)]
        assert len(slide_files)==len(DATA[key]),'Unexpected slide count'
        for i,item in enumerate(DATA[key],1):
            note=ET.fromstring(archive.read(f'ppt/notesSlides/notesSlide{i}.xml'))
            text=' '.join(x.text or '' for x in note.findall('.//a:t',NS))
            assert 'Notes' in text and 'Sources' in text and item['notes'] in text,f'Missing notes on {i}'
            assert 'Chuyển tiếp:' in text or i==len(DATA[key]),f'Missing transition on {i}'
            for source in item['sources']:
                if source.startswith('http'):continue
                root=ROOT if source.startswith('docs/presentation/') else SOURCE
                assert (root/source).exists(),f'Missing source locator: {source}'
        external=[]
        for filename in archive.namelist():
            if filename.endswith('.rels'):
                for rel in ET.fromstring(archive.read(filename)):
                    if rel.get('TargetMode')=='External':external.append(rel.get('Target'))
        assert DATA['demoUrl'] in external,'Missing live demo hyperlink'
        chart_files=[n for n in archive.namelist() if re.search(r'/charts/chart\d+\.xml$',n)]
    reader=PdfReader(OUT/(base+'.pdf'))
    assert len(reader.pages)==len(DATA[key]),'PDF and PPTX page counts differ'
    assert all(len(page.extract_text().strip())>10 for page in reader.pages),'Expected searchable native PDF'
    receipt=json.loads((ROOT/'.rebuild-check/presentation-build'/f'{base}.validation.json').read_text())
    digest=hashlib.sha256(pptx.read_bytes()).hexdigest()
    assert digest==receipt['finalSha256'],'Validated PPTX changed after finalization'
    assert receipt['presentationLayout']['finding_count']==0,'Layout findings remain'
    assert receipt['fontSelection']['passed'],'Font validation failed'
    report['decks'].append({'file':pptx.name,'slides':len(slide_files),'pdfPages':len(reader.pages),'notes':len(DATA[key]),'nativeCharts':len(chart_files),'sha256':digest,'structuralValidation':receipt['packageIntegrity']['status'],'layoutValidation':'pass'})
with zipfile.ZipFile(OUT/'DineFlow_Speaker_Notes.docx') as archive:
    document=ET.fromstring(archive.read('word/document.xml'))
    ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    text=' '.join(t.text or '' for t in document.findall('.//w:t',ns))
    for term in ['3–5 phút','10–15 phút','20–30 phút']:assert term in text
    for item in DATA['productSlides']+DATA['portfolioSlides']:assert item['notes'] in text
    links=ET.fromstring(archive.read('word/_rels/document.xml.rels'))
    for rel in links:
        target=rel.get('Target','')
        if target.startswith('https://github.com/mtthuyling/DineFlow/blob/'):
            local=target.split(DATA['sourceCommit']+'/',1)[-1]
            assert not (SOURCE/local).is_dir(),'Directory source should use GitHub tree link'
qr=json.loads((OUT/'source/qr-validation.json').read_text())
assert qr['passed'] and qr['decoded']==DATA['demoUrl']
report['qr']=qr
report['wordPdfPages']=len(PdfReader(ROOT/'.rebuild-check/presentation-build/native-review/DineFlow_Speaker_Notes.pdf').pages)
report['requiredFilesPresent']=all((OUT/name).exists() for name in ['DineFlow_Speaker_Notes.docx','DineFlow_CV_Description.md','DineFlow_Brand_Guidelines.md','DineFlow_Feature_Coverage.md'])
assert report['requiredFilesPresent']
(OUT/'source/delivery-validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False,indent=2))
