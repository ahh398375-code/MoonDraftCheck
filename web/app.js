(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const input = get('manuscript'), status = get('status'), auditBtn = get('audit');
  const byteLimit = 2 * 1024 * 1024, batch = 80;
  const fmt = new Intl.NumberFormat('zh-CN');
  const encoder = new TextEncoder();
  const labels = {
    CHAPTER_SEQUENCE:['章节顺序异常','核对相邻标题和章号，确认是否有漏章或乱序。'],
    DUPLICATE_NUMBER:['章号重复','查看重复的章号，保留正确标题。'],
    EMPTY_CHAPTER:['空章','确认该章是否遗漏正文或只是误识别的标题。'],
    SHORT_CHAPTER:['章节过短','按自定义最低汉字数检查，短章不一定有问题。'],
    DUPLICATE_CHAPTER_BODY:['章节正文重复','比较重复的章节正文，确认是否误复制。'],
    DUPLICATE_PARAGRAPH:['长段落重复','比对相同段落，区分有意回环与误粘贴。'],
    UNASSIGNED_TEXT:['标题前文字','确认这段是导语、说明或漏写的章标题。短篇导语可以选择短篇模式。'],
    INDENT:['段首缩进','正文自然段应保留恰好两个全角空格，不是半角空格。'],
    NESTED_DOUBLE_QUOTE:['双引号嵌套','核对对话是否多写了前引号或使用了正确的内层引号。'],
    ORPHAN_QUOTE:['缺少前引号','查看该行之前的对话，补全对应标点或修正标点用途。'],
    UNCLOSED_QUOTE:['缺少后引号','查看起始对话，确认引号是否在该章正确闭合。'],
    NO_CHAPTER:['未发现章节','明确章标题，或对纯数字短节稿选择短篇格式。'],
    INVALID_RANGE:['章号范围无效','调整起始章和末章的数字范围。'],
    OUTSIDE_RANGE:['超出指定章号','核对实际章节与设定范围。'],
    MISSING_CHAPTER:['缺少指定章','在原稿目录中核对缺失章节。'],
    DUPLICATE_END_MARKER:['重复完结标记','保留全文最后的一处完结标记；不必每章加。'],
    END_MARKER_BEFORE_CHAPTER:['完结标记位置异常','完结标记应出现在正文全部写完之后。'],
    TEXT_AFTER_END:['完结标记后仍有文字','移至全文末尾，或核对是否意外残留说明和稿件。']
  };
  let current = null, revision = 0, issueLimit = batch, chapterLimit = batch, loadTicket = 0;
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = String(text);
    if (cls) node.className = cls;
    return node;
  };
  const setStatus = (message, type='') => {
    status.textContent = message;
    status.className = 'status' + (type ? ' ' + type : '');
  };
  function info() {
    const size = encoder.encode(input.value).length;
    get('inputInfo').textContent = input.value
      ? fmt.format(size) + ' 字节 · ' + fmt.format(input.value.split('\n').length) + ' 行' + (size > byteLimit ? ' · 超过网页上限' : '')
      : '尚未输入稿件';
  }
  function clearReport(message='稿件已更新，请重新审阅。') {
    revision += 1;
    current = null;
    auditBtn.disabled = false;
    ['chapterCount','hanCount','charCount','issueCount'].forEach(id => get(id).textContent='—');
    get('completion').textContent='完结标记：待检查';
    get('download').disabled=true;
    get('filter').replaceChildren(new Option('所有问题','all'));
    get('filter').disabled=true;
    get('issues').replaceChildren(el('div','等待审阅结果。','empty'));
    const row=el('tr'), td=el('td','暂无统计','empty'); td.colSpan=5; row.append(td);
    get('chapters').replaceChildren(row);
    get('moreIssues').hidden=true;
    get('moreChapters').hidden=true;
    setStatus(message);
  }
  function changeInput() { loadTicket += 1; info(); clearReport(); }
  input.addEventListener('input',changeInput);
  ['format','start','end','minHan','repeatMin'].forEach(id => get(id).addEventListener('change',()=>clearReport('检查设置已更新，请重新审阅。')));
  get('clear').addEventListener('click',()=>{input.value='';get('file').value='';changeInput();input.focus();});
  function setText(text, message) {input.value=text;changeInput();setStatus(message);}
  get('file').addEventListener('change',async event => {
    const file=event.target.files?.[0]; if(!file) return;
    const ticket=++loadTicket;
    if(file.size>byteLimit){event.target.value='';setStatus('文件超过网页 2 MiB 上限。请使用命令行检查较大文件。','error');return;}
    try {
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(ticket!==loadTicket) return;
      setText(text,'文件已读取，只存在本页内存中，请开始审阅。');
    } catch (_) { if(ticket===loadTicket) setStatus('文件不是有效的 UTF-8 TXT；原稿未更改。','error'); }
    event.target.value='';
  });
  function sample(short) {
    const examples=globalThis.MoonDraftExamples;
    if(!examples) {setStatus('示例资源缺失。','error');return;}
    get('format').value=short?'short':'long';
    get('start').value='1';get('end').value=short?'2':'5';
    get('minHan').value='0';get('repeatMin').value='20';
    setText(short?examples.clean:examples.issues,'已载入虚构示例。');
    void runAudit();
  }
  get('demoClean').addEventListener('click',()=>sample(true));
  get('demoIssues').addEventListener('click',()=>sample(false));
  function number(id, low, high) {
    const raw=get(id).value;
    if(!/^\d+$/.test(raw)) throw Error('请输入有效整数。');
    const n=Number(raw);
    if(!Number.isSafeInteger(n)||n<low||n>high) throw Error('设置数值超出允许范围。');
    return n;
  }
  function locate(line) {
    if(line<1) return;
    const rows=input.value.split('\n');
    if(line>rows.length) return;
    let offset=0;
    for(let i=0;i<line-1;i++) offset+=rows[i].length+1;
    input.focus({preventScroll:true});
    input.setSelectionRange(offset,offset+rows[line-1].length);
    // Textareas do not expose line geometry; scroll near the chosen logical line.
    input.scrollTop=(line-1)/Math.max(1,rows.length-1)*Math.max(0,input.scrollHeight-input.clientHeight);
    input.scrollIntoView({block:'nearest',behavior:'smooth'});
  }
  function issueList() {
    if(!current) return;
    const wanted=get('filter').value;
    const findings=current.findings.filter(f=>wanted==='all'||f.code===wanted);
    const list=get('issues'); const nodes=document.createDocumentFragment();
    if(!findings.length) nodes.append(el('div',current.findings.length?'当前筛选没有问题。':'没有发现所支持规则范围内的问题。','empty'));
    for(const f of findings.slice(0,issueLimit)){
      const [title,tip]=labels[f.code]||[f.code,'请复核相应章节和原始行。'];
      const box=el('article',undefined,'issue'), top=el('div',undefined,'issue-top'), heading=el('div');
      heading.append(el('div',title,'issue-label'),el('span',f.code,'code'));
      const btn=el('button',f.line>0?'第 '+f.line+' 行 ↗':'章号 '+f.chapter,'locate');btn.type='button';btn.disabled=f.line<1;
      btn.addEventListener('click',()=>locate(f.line));
      top.append(heading,btn);
      box.append(top,el('p',(f.chapter>0?'第 '+f.chapter+' 章 · ':'')+f.detail),el('p',tip,'suggestion'));
      nodes.append(box);
    }
    list.replaceChildren(nodes);
    get('moreIssues').hidden=findings.length<=issueLimit;
    get('moreIssues').textContent='再显示问题（已显示 '+ Math.min(issueLimit,findings.length)+' / '+findings.length+'）';
  }
  function chapterList(){
    if(!current)return;
    const nodes=document.createDocumentFragment();
    for(const ch of current.chapters.slice(0,chapterLimit)){
      const row=el('tr');const first=el('td',ch.number);
      const line=el('td'), button=el('button',ch.line+' ↗','locate');button.type='button';button.addEventListener('click',()=>locate(ch.line));line.append(button);
      row.append(first,line,el('td',fmt.format(ch.han)),el('td',fmt.format(ch.nonspace)),el('td',fmt.format(ch.paragraphs)));nodes.append(row);
    }
    if(!current.chapters.length){const row=el('tr'),td=el('td','未识别到章节','empty');td.colSpan=5;row.append(td);nodes.append(row);}
    get('chapters').replaceChildren(nodes);
    get('moreChapters').hidden=current.chapters.length<=chapterLimit;
    get('moreChapters').textContent='再显示章节（已显示 '+Math.min(current.chapters.length,chapterLimit)+' / '+current.chapters.length+'）';
  }
  get('filter').addEventListener('change',()=>{issueLimit=batch;issueList();});
  get('moreIssues').addEventListener('click',()=>{issueLimit+=batch;issueList();});
  get('moreChapters').addEventListener('click',()=>{chapterLimit+=batch;chapterList();});
  function render(report, duration){
    current=report;issueLimit=chapterLimit=batch;
    get('chapterCount').textContent=fmt.format(report.chapters.length);
    get('hanCount').textContent=fmt.format(report.han);
    get('charCount').textContent=fmt.format(report.nonspace);
    get('issueCount').textContent=fmt.format(report.findings.length);
    get('completion').textContent=report.end_marker_line>0?'完结标记：第 '+report.end_marker_line+' 行（请结合问题清单核对）':'完结标记：未检测到（可选，不代表作品未完结）';
    get('filter').replaceChildren(new Option('所有问题','all'));
    const codes=[...new Set(report.findings.map(f=>f.code))];
    for(const code of codes)get('filter').append(new Option(labels[code]?.[0]||code,code));
    get('filter').disabled=!codes.length;
    issueList();chapterList();get('download').disabled=false;
    setStatus('审阅完成 · MoonBit 核心 '+Math.round(duration)+' ms · '+(report.findings.length?'请人工核对提醒。':'未发现规则范围内的问题。'),'ok');
  }
  async function runAudit(){
    const text=input.value;
    if(!text.trim()){setStatus('请先粘贴稿件或打开 TXT 文件。','error');return;}
    if(encoder.encode(text).length>byteLimit){setStatus('稿件超过网页 2 MiB 上限。请使用命令行检查。','error');return;}
    let args;
    try{const start=number('start',1,9999),end=number('end',0,9999);if(end&&end<start) throw Error('末章号不能小于起始章号。');args=[text,start,end,number('minHan',0,1000000),number('repeatMin',1,1000000),get('format').value==='short'];}
    catch(err){setStatus(err.message,'error');return;}
    clearReport('正在本地审阅……');const run=revision;auditBtn.disabled=true;
    await new Promise(resolve=>setTimeout(resolve,0));
    if(run!==revision)return;
    try{
      if(typeof globalThis.MoonDraftCheck?.audit!=='function')throw Error('MoonBit 核心尚未加载。请按 README 重新构建网页。');
      const started=performance.now();
      const report=JSON.parse(globalThis.MoonDraftCheck.audit(...args));
      if(report.schema!=='moondraft-audit/v1')throw Error('报告格式不兼容。');
      render(report,performance.now()-started);
    } catch(err){setStatus('审阅失败：'+(err.message||'未知错误。'),'error');}
    finally{if(run===revision)auditBtn.disabled=false;}
  }
  auditBtn.addEventListener('click',()=>void runAudit());
  get('download').addEventListener('click',()=>{
    if(!current)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:'application/json;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='moondraft-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
})();
