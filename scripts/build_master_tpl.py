#!/usr/bin/env python3
"""
Build the pruned Master HWPX Template Shell (src/js/hwpx_master_tpl.js)
directly from the real Gyeongun Elementary official HWPX document.
Preserves 100% of BinData/*, Contents/header.xml, styles, cover shapes,
TOC, section banners, and table formatting while pruning redundant rows/blocks
to keep the standalone HTML bundle compact and deterministic.
"""
import base64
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

HP = f"{{{NS_MAP['hp']}}}"


def q(tag):
    return f"{HP}{tag}"


def prune_table_rows(tbl, keep_indices, reset_rowspan_on=None):
    """
    Keep only rows at `keep_indices` (0-based in original table),
    resetting rowSpan="1" on rows whose original index is in `reset_rowspan_on`,
    then re-indexing cellAddr/@rowAddr sequentially and updating rowCnt.
    """
    reset_rowspan_on = set(reset_rowspan_on or [])
    orig_trs = tbl.findall("./hp:tr", NS_MAP)
    kept = []
    for idx in keep_indices:
        tr = orig_trs[idx]
        if idx in reset_rowspan_on:
            for tc in tr.findall("./hp:tc", NS_MAP):
                sp = tc.find("./hp:cellSpan", NS_MAP)
                if sp is not None:
                    sp.set("rowSpan", "1")
        kept.append(tr)
    # Remove all existing tr children
    for tr in list(orig_trs):
        tbl.remove(tr)
    # Re-append kept rows with sequential rowAddr
    for new_r, tr in enumerate(kept):
        for tc in tr.findall("./hp:tc", NS_MAP):
            addr = tc.find("./hp:cellAddr", NS_MAP)
            if addr is not None:
                addr.set("rowAddr", str(new_r))
        tbl.append(tr)
    tbl.set("rowCnt", str(len(kept)))


def validate_all_tables(root):
    """Verify every table has a complete, non-overlapping 2D cell grid."""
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
        orig_entries = [(info, zin.read(info.filename)) for info in zin.infolist()]

    # Capture original root opening tag xmlns attributes so every declaration is preserved
    root = ET.fromstring(sec_raw)
    ps = list(root)
    assert len(ps) == 373, f"Expected 373 top-level paragraphs, got {len(ps)}"

    # Locate original tables (document order)
    orig_tbls = root.findall(".//hp:tbl", NS_MAP)
    assert len(orig_tbls) == 61, f"Expected 61 tables, got {len(orig_tbls)}"

    # 1. Prune dynamic tables to clean header + 1 unmerged prototype row (+ footer/sum row)
    # TBL#09: Ⅱ-4 학년 경영 조직 (3x7 -> header 0 + proto 1)
    prune_table_rows(orig_tbls[9], [0, 1])
    # TBL#10: Ⅲ-1 교과별 연간 배당 기준 (10x14 -> headers 0,1,2 + proto subj 3 + 창체 8 + 계 9)
    prune_table_rows(orig_tbls[10], [0, 1, 2, 3, 8, 9], reset_rowspan_on=[3])
    # TBL#13: Ⅲ-2 1학기 연간 시간 운영 계획 (25x19 -> headers 0,1,2 + proto 3 + 계 24)
    prune_table_rows(orig_tbls[13], [0, 1, 2, 3, 24], reset_rowspan_on=[3])
    # TBL#14: Ⅲ-2 2학기 연간 시간 운영 계획 (29x19 -> headers 0,1,2 + proto 3 + 계 28)
    prune_table_rows(orig_tbls[14], [0, 1, 2, 3, 28], reset_rowspan_on=[3])
    # TBL#15: Ⅲ-3 교육과정 연간지도 계획 (23x10 -> headers 0,1 + proto 2 + 계 22)
    prune_table_rows(orig_tbls[15], [0, 1, 2, 22], reset_rowspan_on=[2])
    # TBL#21: Ⅲ-4 다. 시수 운영 (8x6 -> header 0 + proto subj 1 + 창체 6 + 계 7)
    prune_table_rows(orig_tbls[21], [0, 1, 6, 7], reset_rowspan_on=[1])
    # TBL#22: Ⅲ-4 라. 과목별 증감 운영 계획 (3x6 -> headers 0,1 + proto 2)
    prune_table_rows(orig_tbls[22], [0, 1, 2])
    # TBL#23: Ⅳ-1 교과 운영 계획 (14x3 -> 목표 0 + 교과역량 1 + 성취기준 2 + 핵심아이디어 3)
    prune_table_rows(orig_tbls[23], [0, 1, 2, 3])
    # TBL#31: Ⅳ-2 바. 1학기 창체 (84x8 -> headers 0,1 + proto 2 + sum 83)
    prune_table_rows(orig_tbls[31], [0, 1, 2, 83], reset_rowspan_on=[2])
    # TBL#32: Ⅳ-2 바. 2학기 창체 (58x8 -> headers 0,1 + proto 2 + sum 57)
    prune_table_rows(orig_tbls[32], [0, 1, 2, 57], reset_rowspan_on=[2])
    # TBL#33: Ⅳ-3 학교 안전교육 7대 표준안 (54x8 -> headers 0,1 + proto 2 + sum 53)
    prune_table_rows(orig_tbls[33], [0, 1, 2, 53], reset_rowspan_on=[2])
    # TBL#34: Ⅳ-3 범교과 개별 계획표 (17x5 -> header 0 + proto 1 + sum 16)
    prune_table_rows(orig_tbls[34], [0, 1, 16])
    # TBL#56: Ⅳ-4 현장체험학습 (3x7 -> header 0 + proto 1)
    prune_table_rows(orig_tbls[56], [0, 1])
    # TBL#57: Ⅳ-5 프로젝트 학습 계획 (22x8 -> header 0 + proto 1)
    prune_table_rows(orig_tbls[57], [0, 1], reset_rowspan_on=[1])

    # 2. Prune redundant top-level paragraph ranges (keep exact landmark objects)
    # Mark landmark paragraphs by object id BEFORE removing paragraphs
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
        range(119, 151),  # Duplicate Ⅲ-3 tables (TBL#16..TBL#18) & empty spacers
        range(174, 187),  # Duplicate Ⅳ-1 subject banners/tables (math/ba/seul/jeul)
        range(235, 302),  # Duplicate Ⅳ-3 topic headings & tables (TBL#35..TBL#55)
    ]
    to_remove = set()
    for rng in remove_ranges:
        to_remove.update(rng)

    for idx in sorted(to_remove, reverse=True):
        root.remove(ps[idx])

    new_ps = list(root)
    new_tbls = root.findall(".//hp:tbl", NS_MAP)

    # Validate 100% of remaining tables
    valid_cnt = validate_all_tables(root)
    print(f"Validated {valid_cnt} tables in pruned template (top-level paragraphs: {len(new_ps)}).")

    # Build landmark index map
    p_idx_map = {k: new_ps.index(el) for k, el in landmarks_p.items()}
    # Map tables inside landmark paragraphs directly
    tbl_by_obj = {el: i for i, el in enumerate(new_tbls)}
    t_idx_map = {}
    for k, pel in landmarks_p.items():
        ts = pel.findall(".//hp:tbl", NS_MAP)
        if len(ts) == 1:
            t_idx_map[k] = tbl_by_obj[ts[0]]
        elif len(ts) > 1:
            t_idx_map[k] = [tbl_by_obj[x] for x in ts]

    # Serialize pruned section0.xml preserving ALL original xmlns declarations on <hs:sec>
    sec_xml = ET.tostring(root, encoding="unicode")
    assert "ns0:" not in sec_xml and "ns1:" not in sec_xml, "Namespace mangling detected!"
    # Restore all 14 xmlns declarations on <hs:sec ...> (ET only writes used ones)
    orig_sec_open = re.search(r"<hs:sec\b[^>]*>", sec_raw).group(0)
    sec_xml = re.sub(r"<hs:sec\b[^>]*>", orig_sec_open, sec_xml, count=1)
    sec_xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' + sec_xml
    sec_bytes = sec_xml.encode("utf-8")

    # Repack pruned template ZIP in memory (preserving exact BinData, header.xml, mimetype)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zout:
        # Write mimetype first uncompressed (HWPX / OCF spec)
        for info, data in orig_entries:
            if info.filename == "mimetype":
                zi = zipfile.ZipInfo("mimetype")
                zi.compress_type = zipfile.ZIP_STORED
                zout.writestr(zi, data)
        for info, data in orig_entries:
            if info.filename == "mimetype":
                continue
            out_data = sec_bytes if info.filename == "Contents/section0.xml" else data
            zi = zipfile.ZipInfo(info.filename)
            zi.compress_type = zipfile.ZIP_DEFLATED
            zout.writestr(zi, out_data)

    zip_bytes = buf.getvalue()
    b64 = base64.b64encode(zip_bytes).decode("ascii")

    tpl_map = {"p": p_idx_map, "t": t_idx_map, "pCount": len(new_ps), "tCount": len(new_tbls)}

    js_out = (
        "/* ---------- 실제 경운초 공식 HWPX 마스터 서식 틀 (100% 원본 스타일·이미지·도형 보존) ---------- */\n"
        f"const HWPX_TPL_MAP = {json.dumps(tpl_map, ensure_ascii=False)};\n"
        f'const HWPX_MASTER_TPL_B64 = "{b64}";\n'
    )
    os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write(js_out)

    print(
        f"Wrote {OUT_JS}: ZIP={len(zip_bytes)/1024:.1f} KB, "
        f"section0.xml={len(sec_bytes)/1024:.1f} KB (down from {len(sec_raw)/1024:.1f} KB), "
        f"JS={len(js_out)/1024:.1f} KB"
    )
    print("TPL_MAP.p:", json.dumps(p_idx_map, ensure_ascii=False))
    print("TPL_MAP.t:", json.dumps(t_idx_map, ensure_ascii=False))


if __name__ == "__main__":
    main()
