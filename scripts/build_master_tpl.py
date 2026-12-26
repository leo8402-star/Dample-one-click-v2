#!/usr/bin/env python3
"""
Build the pruned Master HWPX Template Shell (src/js/hwpx_master_tpl.js)
directly from the real Gyeongun Elementary official HWPX document.
Preserves 100% of BinData/*, styles, cover shapes, Page 2 (경운 교육의 방향),
TOC, section banners, and table formatting while:
  - Normalizing pruned prototype row cellSz/@height so vertically merged prototype cells
    never inflate single rows into multi-row giant gaps
  - Adding keepWithNext="1" paraPr clones in Contents/header.xml and applying them to all
    chapter/section/table headings so table titles (e.g. ◐ 평상기... ◑, ▣ ...) always stay
    glued to their table when flowing across page boundaries
  - Setting treatAsChar="0" pageBreak="CELL" on large/dynamic tables so tables start
    immediately beneath their headings without leaving blank pages
"""
import base64
import copy
import io
import json
import os
import re
import zipfile
import xml.etree.ElementTree as ET

SRC_HWPX = "/home/antigravity/upload/41e51961-c2db-463f-9f72-fd46a15e5826/(붙임)2026학년도_1학년_교육과정_편성·운영_계획.hwpx"
OUT_JS = "/home/antigravity/dample-curriculum/src/js/hwpx_master_tpl.js"

NS_MAP = {
    "ha": "http://www.hancom.co.kr/hwpml/2011/app",
    "hp": "http://www.hancom.co.kr/hwpml/2011/paragraph",
    "hp10": "http://www.hancom.co.kr/hwpml/2016/paragraph",
    "hs": "http://www.hancom.co.kr/hwpml/2011/section",
    "hc": "http://www.hancom.co.kr/hwpml/2011/core",
    "hh": "http://www.hancom.co.kr/hwpml/2011/head",
    "hhs": "http://www.hancom.co.kr/hwpml/2011/history",
    "hm": "http://www.hancom.co.kr/hwpml/2011/master-page",
    "hpf": "http://www.hancom.co.kr/schema/2011/hpf",
    "dc": "http://purl.org/dc/elements/1.1/",
    "opf": "http://www.idpf.org/2007/opf/",
    "ooxmlchart": "http://www.hancom.co.kr/hwpml/2016/ooxmlchart",
    "epub": "http://www.idpf.org/2007/ops",
    "config": "urn:oasis:names:tc:opendocument:xmlns:config:1.0",
}
for prefix, uri in NS_MAP.items():
    ET.register_namespace(prefix, uri)


def build_bf_solid_lookup(hdr_root):
    """Map any borderFillIDRef with DOUBLE_SLIM topBorder to an exact SOLID-top counterpart in header.xml."""
    def bf_sig(bf):
        def side(name):
            el = bf.find(f"./hh:{name}", NS_MAP)
            return (el.attrib.get("type"), el.attrib.get("width"), el.attrib.get("color")) if el is not None else None
        fill = bf.find(".//hh:winBrush", NS_MAP)
        f_sig = (fill.attrib.get("faceColor"), fill.attrib.get("hatchColor")) if fill is not None else None
        return (side("leftBorder"), side("rightBorder"), side("topBorder"), side("bottomBorder"), f_sig)

    sigs = {}
    by_id = {}
    for bf in hdr_root.findall(".//hh:borderFill", NS_MAP):
        bid = bf.attrib["id"]
        s = bf_sig(bf)
        by_id[bid] = s
        sigs.setdefault(s, []).append(bid)

    solid_map = {}
    thin_bot_map = {}
    for bid, s in by_id.items():
        if s[2] and s[2][0] == "DOUBLE_SLIM":
            for w in ("0.12 mm", "0.1 mm", "0.4 mm"):
                cand = (s[0], s[1], ("SOLID", w, s[2][2]), s[3], s[4])
                if cand in sigs:
                    solid_map[bid] = sigs[cand][0]
                    break
        if s[3] and s[3][0] == "SOLID" and s[3][1] in ("0.4 mm", "0.5 mm", "0.7 mm"):
            for w in ("0.12 mm", "0.1 mm"):
                cand = (s[0], s[1], s[2], ("SOLID", w, s[3][2]), s[4])
                if cand in sigs:
                    thin_bot_map[bid] = sigs[cand][0]
                    break
    return solid_map, thin_bot_map


def add_keep_with_next_para_prs(hdr_root, orig_ids):
    """Clone selected <hh:paraPr> definitions in header.xml with keepWithNext='1' and widowOrphan='1'."""
    pprops = hdr_root.find(".//hh:paraProperties", NS_MAP)
    existing = pprops.findall("./hh:paraPr", NS_MAP)
    next_id = max(int(x.attrib["id"]) for x in existing) + 1
    by_id = {x.attrib["id"]: x for x in existing}
    kwn_map = {}
    for oid in sorted(set(orig_ids), key=int):
        src = by_id.get(str(oid))
        if src is None:
            continue
        cloned = copy.deepcopy(src)
        cloned.set("id", str(next_id))
        br = cloned.find("./hh:breakSetting", NS_MAP)
        if br is not None:
            br.set("keepWithNext", "1")
            br.set("widowOrphan", "1")
            br.set("keepLines", "1")
        pprops.append(cloned)
        kwn_map[str(oid)] = str(next_id)
        next_id += 1
    pprops.set("itemCnt", str(len(pprops.findall("./hh:paraPr", NS_MAP))))
    return kwn_map


def row_bf_map(tr):
    out = {}
    for tc in tr.findall("./hp:tc", NS_MAP):
        addr = tc.find("./hp:cellAddr", NS_MAP)
        if addr is not None:
            out[addr.attrib["colAddr"]] = tc.attrib.get("borderFillIDRef", "")
    return out


def extract_table_bf_spec(tbl, header_cnt, footer_cnt, solid_map, thin_bot_map):
    trs = tbl.findall("./hp:tr", NS_MAP)
    b_start = header_cnt
    b_end = len(trs) - footer_cnt
    if b_end <= b_start:
        return None
    first_raw = row_bf_map(trs[b_start])
    last_raw = row_bf_map(trs[b_end - 1])
    if b_end - b_start >= 3:
        mid_raw = row_bf_map(trs[b_start + 1])
    elif b_end - b_start == 2:
        mid_raw = {c: thin_bot_map.get(bf, bf) for c, bf in last_raw.items()}
    else:
        last_raw = {c: solid_map.get(bf, bf) for c, bf in first_raw.items()}
        mid_raw = {c: thin_bot_map.get(bf, bf) for c, bf in last_raw.items()}

    first_multi = {c: thin_bot_map.get(bf, bf) for c, bf in first_raw.items()} if b_end - b_start == 1 else dict(first_raw)
    mid = {}
    last = {}
    for c, fbf in first_raw.items():
        mbf = solid_map.get(mid_raw.get(c, solid_map.get(fbf, fbf)), mid_raw.get(c, solid_map.get(fbf, fbf)))
        lbf = solid_map.get(last_raw.get(c, solid_map.get(fbf, fbf)), last_raw.get(c, solid_map.get(fbf, fbf)))
        mid[c] = mbf
        last[c] = lbf
    return {"single": first_raw, "first": first_multi, "mid": mid, "last": last}


def set_flowable_table(tbl):
    tbl.set("pageBreak", "CELL")
    pos = tbl.find("./hp:pos", NS_MAP)
    if pos is not None:
        pos.set("treatAsChar", "0")


def prune_table_rows(tbl, keep_indices, reset_rowspan_on=None, override_row_height=None):
    """
    Prune rows to keep_indices, reset rowSpan='1' on prototype rows,
    AND normalize cellSz/@height on reset rows to single-row height so previously merged
    tall cells (e.g. 5x row height = 11145) never create huge blank gaps!
    """
    reset_rowspan_on = set(reset_rowspan_on or [])
    orig_trs = tbl.findall("./hp:tr", NS_MAP)
    kept = []
    for idx in keep_indices:
        tr = orig_trs[idx]
        if idx in reset_rowspan_on:
            tcs = tr.findall("./hp:tc", NS_MAP)
            # Determine normal 1-row cell height from cells whose original rowSpan == 1
            single_heights = []
            for tc in tcs:
                sp = tc.find("./hp:cellSpan", NS_MAP)
                sz = tc.find("./hp:cellSz", NS_MAP)
                if sp is not None and sz is not None and sp.attrib.get("rowSpan", "1") == "1":
                    single_heights.append(int(sz.attrib["height"]))
            row_h = override_row_height or (min(single_heights) if single_heights else 1800)
            for tc in tcs:
                sp = tc.find("./hp:cellSpan", NS_MAP)
                if sp is not None:
                    sp.set("rowSpan", "1")
                sz = tc.find("./hp:cellSz", NS_MAP)
                if sz is not None:
                    sz.set("height", str(row_h))
        kept.append(tr)
    for tr in list(orig_trs):
        tbl.remove(tr)
    for new_r, tr in enumerate(kept):
        for tc in tr.findall("./hp:tc", NS_MAP):
            addr = tc.find("./hp:cellAddr", NS_MAP)
            if addr is not None:
                addr.set("rowAddr", str(new_r))
        tbl.append(tr)
    tbl.set("rowCnt", str(len(kept)))


def validate_all_tables(root):
    tbls = root.findall(".//hp:tbl", NS_MAP)
    for ti, tbl in enumerate(tbls):
        rc = int(tbl.attrib["rowCnt"])
        cc = int(tbl.attrib["colCnt"])
        trs = tbl.findall("./hp:tr", NS_MAP)
        assert len(trs) == rc, f"TBL#{ti}: rowCnt={rc} != len(trs)={len(trs)}"
        grid = [[False] * cc for _ in range(rc)]
        for ri, tr in enumerate(trs):
            for tc in tr.findall("./hp:tc", NS_MAP):
                addr = tc.find("./hp:cellAddr", NS_MAP)
                span = tc.find("./hp:cellSpan", NS_MAP)
                c = int(addr.attrib["colAddr"])
                r = int(addr.attrib["rowAddr"])
                cs = int(span.attrib["colSpan"])
                rs = int(span.attrib["rowSpan"])
                assert r == ri, f"TBL#{ti} R{ri}: cellAddr rowAddr={r} != {ri}"
                assert 0 <= c and c + cs <= cc, f"TBL#{ti} R{ri}: col out of bounds ({c}+{cs}>{cc})"
                assert 0 <= r and r + rs <= rc, f"TBL#{ti} R{ri}: row out of bounds ({r}+{rs}>{rc})"
                for dr in range(rs):
                    for dc in range(cs):
                        assert not grid[r + dr][c + dc], f"TBL#{ti}: overlap at ({r+dr},{c+dc})"
                        grid[r + dr][c + dc] = True
        for r in range(rc):
            for c in range(cc):
                assert grid[r][c], f"TBL#{ti}: hole at ({r},{c})"
    return len(tbls)


def main():
    with zipfile.ZipFile(SRC_HWPX, "r") as zin:
        sec_raw = zin.read("Contents/section0.xml").decode("utf-8")
        hdr_raw = zin.read("Contents/header.xml").decode("utf-8")
        orig_entries = [(info, zin.read(info.filename)) for info in zin.infolist()]

    root = ET.fromstring(sec_raw)
    hdr_root = ET.fromstring(hdr_raw)
    solid_map, thin_bot_map = build_bf_solid_lookup(hdr_root)

    ps = list(root)
    assert len(ps) == 373, f"Expected 373 top-level paragraphs, got {len(ps)}"
    orig_tbls = root.findall(".//hp:tbl", NS_MAP)
    assert len(orig_tbls) == 61, f"Expected 61 tables, got {len(orig_tbls)}"

    # 0. Extract exact first/mid/last borderFill specs BEFORE pruning rows
    bf_specs = {
        "sec2MgmtP": extract_table_bf_spec(orig_tbls[7], 1, 0, solid_map, thin_bot_map),
        "sec2OrgP": extract_table_bf_spec(orig_tbls[9], 1, 0, solid_map, thin_bot_map),
        "sec3HoursTblP": extract_table_bf_spec(orig_tbls[10], 3, 2, solid_map, thin_bot_map),
        "sec3AutoHoursP": extract_table_bf_spec(orig_tbls[21], 1, 2, solid_map, thin_bot_map),
        "sec3AutoDiffP": extract_table_bf_spec(orig_tbls[22], 2, 0, solid_map, thin_bot_map),
        "sec4TopicTblP": extract_table_bf_spec(orig_tbls[34], 1, 1, solid_map, thin_bot_map),
        "sec4FieldTripP": extract_table_bf_spec(orig_tbls[56], 1, 0, solid_map, thin_bot_map),
        "sec4SubjLastRow": row_bf_map(orig_tbls[23].findall("./hp:tr", NS_MAP)[-1]),
    }

    # 0b. Create keepWithNext="1" paraPr clones in header.xml & apply to EVERY heading/table-title paragraph!
    # So whenever a table moves to the next page (e.g. ◐ 평상기... ◑, ▣ ...), its title moves cleanly WITH it!
    kwn_para_indices = [
        71,  # 3. 학년 실태 분석
        74, 76, 81, 85, 88,  # Ⅱ장 제목 및 1~4 소제목
        92, 94, 95, 100, 101, 104,  # Ⅲ장 제목, 1. 편제와 시간 배당, 가. 편제, 나. 시간 배당, ◐ 교과별... ◑, ◐ 평상기... ◑
        116,  # 3. 교육과정 연간지도 계획
        152, 153, 156, 161, 164,  # 4. 교육과정 자율화 계획 및 가~라
        169, 171, 172,  # Ⅳ장 제목, 1. 교과 운영 계획, 교과 배너
        188, 207, 214, 217, 219,  # 2. 창체 및 라~바, ◐영역별 세부 활동내용◐
        228, 229, 233,  # 3. 범교과, ▣ 안전교육, ▣ 범교과 개별 계획 제목
        302, 305, 306,  # 4. 현장체험학습, 5. 교육과정 재구성, 가. 프로젝트
        311, 313, 326, 330, 343, 346, 364,  # Ⅴ장 평가 제목 및 소제목
    ]
    used_pids = [ps[i].attrib.get("paraPrIDRef") for i in kwn_para_indices if ps[i].attrib.get("paraPrIDRef")]
    kwn_map = add_keep_with_next_para_prs(hdr_root, used_pids)
    for i in kwn_para_indices:
        old_pid = ps[i].attrib.get("paraPrIDRef")
        if old_pid in kwn_map:
            ps[i].set("paraPrIDRef", kwn_map[old_pid])

    # Chapter III page flow polish:
    # - Start Chapter III (P092) cleanly at top of a new page (just like Chapter II P074)
    ps[92].set("pageBreak", "1")
    # - Keep TBL#11 (평상기, compact 4-row table) intact so it moves together WITH its keepWithNext title P104
    orig_tbls[11].set("pageBreak", "NONE")
    pos11 = orig_tbls[11].find("./hp:pos", NS_MAP)
    if pos11 is not None:
        pos11.set("treatAsChar", "1")
    # - Start Ⅲ-2 (1학기 연간 시간 운영 계획, full-page table P110) cleanly at top of next page with vertOffset=0
    ps[110].set("pageBreak", "1")
    pos13 = orig_tbls[13].find("./hp:pos", NS_MAP)
    if pos13 is not None:
        pos13.set("vertOffset", "0")

    # Allow large / dynamic tables to flow seamlessly directly under their heading/banner without blank-page jumps
    for ti in (10, 21, 23, 34, 56, 57):
        set_flowable_table(orig_tbls[ti])

    # 1. Prune dynamic tables to clean header + 1 normalized single-row-height prototype (+ footer/sum row)
    prune_table_rows(orig_tbls[9], [0, 1])
    # Compact row height (1750) on TBL#10 so 1~6학년 (up to 10 subjects) fits cleanly with zero blank gaps!
    prune_table_rows(orig_tbls[10], [0, 1, 2, 3, 8, 9], reset_rowspan_on=[3], override_row_height=1750)
    prune_table_rows(orig_tbls[13], [0, 1, 2, 3, 24], reset_rowspan_on=[3])
    prune_table_rows(orig_tbls[14], [0, 1, 2, 3, 28], reset_rowspan_on=[3])
    prune_table_rows(orig_tbls[15], [0, 1, 2, 22], reset_rowspan_on=[2])
    # Clear gray text shading (charPrIDRef='265' -> '4') inherited from original R2 col 3 ('한글 놀이')
    for run in orig_tbls[15].findall(".//hp:run", NS_MAP):
        if run.attrib.get("charPrIDRef") == "265":
            run.set("charPrIDRef", "4")
    prune_table_rows(orig_tbls[21], [0, 1, 6, 7], reset_rowspan_on=[1])
    prune_table_rows(orig_tbls[22], [0, 1, 2])
    prune_table_rows(orig_tbls[23], [0, 1, 2, 3])
    prune_table_rows(orig_tbls[31], [0, 1, 2, 83], reset_rowspan_on=[2])
    prune_table_rows(orig_tbls[32], [0, 1, 2, 57], reset_rowspan_on=[2])
    prune_table_rows(orig_tbls[33], [0, 1, 2, 53], reset_rowspan_on=[2])
    prune_table_rows(orig_tbls[34], [0, 1, 16])
    prune_table_rows(orig_tbls[56], [0, 1])
    prune_table_rows(orig_tbls[57], [0, 1], reset_rowspan_on=[1])

    # Also compact TBL#10 footer rows (창체 & 연간수업시간수) to match 1750 height cleanly
    for ftr in orig_tbls[10].findall("./hp:tr", NS_MAP)[-2:]:
        for tc in ftr.findall("./hp:tc", NS_MAP):
            sz = tc.find("./hp:cellSz", NS_MAP)
            if sz is not None:
                sz.set("height", "1750")

    # 2. Mark landmark paragraphs before pruning duplicate blocks
    landmarks_p = {
        "coverYear": ps[0],
        "coverTitleTblP": ps[3],
        "coverSchoolTblP": ps[23],
        "tocOffice": ps[30],
        "tocSchool": ps[31],
        "sec1OfficeTitle": ps[61],
        "sec1OfficeBox": ps[62],
        "sec1SchoolTitle": ps[65],
        "sec1SchoolDirP": ps[67],
        "sec1AnalysisP": ps[72],
        "sec2Goal1": ps[77],
        "sec2Goal2": ps[78],
        "sec2Goal3": ps[79],
        "sec2SloganP": ps[82],
        "sec2MgmtP": ps[83],
        "sec2FeatureP": ps[86],
        "sec2OrgP": ps[89],
        "sec3SubjListP": ps[97],
        "sec3HoursTblP": ps[102],
        "sec3PeriodTblP": ps[105],
        "sec3WeeklyTblP": ps[107],
        "sec3Sem1OpP": ps[110],
        "sec3Sem2OpP": ps[113],
        "sec3AnnualProtoP": ps[117],
        "sec3AutoAnalysisP": ps[154],
        "sec3AutoTypeP": ps[157],
        "sec3AutoProgP": ps[159],
        "sec3AutoHoursP": ps[162],
        "sec3AutoDiffP": ps[165],
        "sec4SubjBannerP": ps[172],
        "sec4SubjTblP": ps[173],
        "sec4CreTbl29P": ps[215],
        "sec4CreTbl30P": ps[218],
        "sec4CreSem1P": ps[220],
        "sec4CreSem2P": ps[224],
        "sec4SafetyP": ps[230],
        "sec4TopicHeadP": ps[233],
        "sec4TopicTblP": ps[234],
        "sec4FieldTripP": ps[303],
        "sec4ProjectP": ps[307],
        "sec5EvalActualP": ps[327],
        "sec5EvalNoteP": ps[328],
        "sec5CreEvalP": ps[344],
        "sec5CreCritP": ps[347],
    }

    remove_ranges = [
        range(108, 110),  # Extra empty spacer paragraphs before P110 (now clean pageBreak='1')
        range(119, 151),
        range(174, 187),
        range(235, 302),
    ]
    to_remove = set()
    for rng in remove_ranges:
        to_remove.update(rng)

    for idx in sorted(to_remove, reverse=True):
        root.remove(ps[idx])

    new_ps = list(root)
    new_tbls = root.findall(".//hp:tbl", NS_MAP)

    valid_cnt = validate_all_tables(root)
    print(f"Validated {valid_cnt} tables in pruned template (top-level paragraphs: {len(new_ps)}, kwn paraPr clones: {len(kwn_map)}).")

    p_idx_map = {k: new_ps.index(el) for k, el in landmarks_p.items()}
    tbl_by_obj = {el: i for i, el in enumerate(new_tbls)}
    t_idx_map = {}
    for k, pel in landmarks_p.items():
        ts = pel.findall(".//hp:tbl", NS_MAP)
        if len(ts) == 1:
            t_idx_map[k] = tbl_by_obj[ts[0]]
        elif len(ts) > 1:
            t_idx_map[k] = [tbl_by_obj[x] for x in ts]

    # Serialize section0.xml and header.xml preserving exact original xmlns declarations
    sec_xml = ET.tostring(root, encoding="unicode")
    assert "ns0:" not in sec_xml and "ns1:" not in sec_xml, "Namespace mangling in section0.xml!"
    orig_sec_open = re.search(r"<hs:sec\b[^>]*>", sec_raw).group(0)
    sec_xml = re.sub(r"<hs:sec\b[^>]*>", orig_sec_open, sec_xml, count=1)
    sec_xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' + sec_xml
    sec_bytes = sec_xml.encode("utf-8")

    hdr_xml = ET.tostring(hdr_root, encoding="unicode")
    assert "ns0:" not in hdr_xml and "ns1:" not in hdr_xml, "Namespace mangling in header.xml!"
    orig_hdr_open = re.search(r"<hh:head\b[^>]*>", hdr_raw).group(0)
    hdr_xml = re.sub(r"<hh:head\b[^>]*>", orig_hdr_open, hdr_xml, count=1)
    hdr_xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' + hdr_xml
    hdr_bytes = hdr_xml.encode("utf-8")

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zout:
        for info, data in orig_entries:
            if info.filename == "mimetype":
                zi = zipfile.ZipInfo("mimetype")
                zi.compress_type = zipfile.ZIP_STORED
                zout.writestr(zi, data)
        for info, data in orig_entries:
            if info.filename == "mimetype":
                continue
            if info.filename == "Contents/section0.xml":
                out_data = sec_bytes
            elif info.filename == "Contents/header.xml":
                out_data = hdr_bytes
            else:
                out_data = data
            zi = zipfile.ZipInfo(info.filename)
            zi.compress_type = zipfile.ZIP_DEFLATED
            zout.writestr(zi, out_data)

    zip_bytes = buf.getvalue()
    b64 = base64.b64encode(zip_bytes).decode("ascii")

    tpl_map = {"p": p_idx_map, "t": t_idx_map, "bf": bf_specs, "pCount": len(new_ps), "tCount": len(new_tbls)}

    js_out = (
        "/* ---------- 실제 경운초 공식 HWPX 마스터 서식 틀 (100% 원본 스타일·이미지·도형 보존) ---------- */\n"
        f"const HWPX_TPL_MAP = {json.dumps(tpl_map, ensure_ascii=False)};\n"
        f'const HWPX_MASTER_TPL_B64 = "{b64}";\n'
    )
    os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write(js_out)

    print(f"Wrote {OUT_JS}: ZIP={len(zip_bytes)/1024:.1f} KB, JS={len(js_out)/1024:.1f} KB")


if __name__ == "__main__":
    main()
