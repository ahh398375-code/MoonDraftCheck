///|
test "chapter numbering" {
  assert_eq(chapter_number("第1章 开端"), 1)
  assert_eq(chapter_number("第十二章"), 12)
  assert_eq(chapter_number("第一百零六章 回家"), 106)
  assert_eq(chapter_number("第２章"), 2)
  assert_eq(chapter_number("　　第一章"), -1)
  assert_eq(chapter_number("第零章"), -1)
  assert_eq(chapter_number("第三百百章"), -1)
  assert_eq(chapter_number("第一千零二章"), 1002)
}

///|
test "clean manuscript exact counts incl extension" {
  let r = audit(
    "第1章 归来\n　　甲乙“丙丁”。\n\n第二章 离开\n　　𠀀戊。\n",
    1, 0, 20,
  )
  assert_eq(r.chapters.length(), 2)
  assert_eq(r.findings.length(), 0)
  assert_eq(r.han, 6)
  assert_eq(r.nonspace, 10)
  assert_eq(r.chapters[0].han, 4)
  assert_eq(r.chapters[1].han, 2)
}

///|
test "gap duplicate and indent" {
  let r = audit(
    "第1章\n　　下雨。\n第3章\n少空格。\n第3章\n", 1, 0, 20,
  )
  assert_eq(r.chapters.length(), 3)
  let codes = r.findings.map(fn(x) { x.code })
  assert_true(codes.contains("CHAPTER_SEQUENCE"))
  assert_true(codes.contains("DUPLICATE_NUMBER"))
  assert_true(codes.contains("INDENT"))
  assert_true(codes.contains("EMPTY_CHAPTER"))
}

///|
test "chapter and paragraph duplication" {
  let r = audit(
    "第1章\n　　今天太阳从东边升起来，街口的小花也慢慢开了。\n第2章\n　　今天太阳从东边升起来，街口的小花也慢慢开了。\n",
    1, 0, 10,
  )
  let codes = r.findings.map(fn(x) { x.code })
  assert_true(codes.contains("DUPLICATE_PARAGRAPH"))
  assert_true(codes.contains("DUPLICATE_CHAPTER_BODY"))
}

///|
test "quote matching across paragraphs and chapters" {
  let r = audit(
    "第1章\n　　“别去。\n　　我还没说完。”\n第2章\n　　“回来了。\n",
    1, 0, 20,
  )
  assert_eq(r.findings.length(), 1)
  assert_eq(r.findings[0].code, "UNCLOSED_QUOTE")
}

///|
test "empty and preface" {
  let r = audit("说明\n", 1, 0, 20)
  assert_eq(r.chapters.length(), 0)
  assert_eq(r.findings.length(), 3)
}

///|
test "custom start and min length" {
  let r = audit("第73章\n　　新的一天。\n", 73, 10, 20)
  assert_eq(r.findings.length(), 1)
  assert_eq(r.findings[0].code, "SHORT_CHAPTER")
}

///|
test "short repeated dialogue not flagged" {
  let r = audit("第一章\n　　好。\n　　好。\n", 1, 0, 20)
  assert_eq(r.findings.length(), 0)
}

///|
test "explicit range missing last and middle" {
  let r = audit_range(
    "第73章\n　　风停了。\n第75章\n　　天亮了。", 73, 76, 0, 20,
  )
  let missing = r.findings.filter(fn(x) { x.code == "MISSING_CHAPTER" })
  assert_eq(missing.length(), 2)
  assert_eq(missing[0].chapter, 74)
  assert_eq(missing[1].chapter, 76)
}

///|
test "BOM and CRLF" {
  let r = audit("\uFEFF第一章\r\n　　春风。\r\n", 1, 0, 20)
  assert_eq(r.han, 2)
  assert_eq(r.findings.length(), 0)
}

///|
test "out of scope chapter" {
  let r = audit_range("第9章\n　　春风。", 1, 2, 0, 20)
  assert_true(r.findings.map(fn(x) { x.code }).contains("OUTSIDE_RANGE"))
}

///|
test "relative line reference" {
  let r = audit(
    "第1章\n　　这是一条特别长的测试段落，用来核对重复内容。\n　　这是一条特别长的测试段落，用来核对重复内容。",
    1, 0, 10,
  )
  assert_eq(r.findings.length(), 1)
  assert_eq(r.findings[0].line, 3)
  assert_eq(r.findings[0].code, "DUPLICATE_PARAGRAPH")
}
