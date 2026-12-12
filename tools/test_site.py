"""站点索引和上架回归测试。运行 python -X utf8 tools/test_site.py。"""

import base64
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import apply_inbox
import build_index
import dev_server
import joblib


class SiteTest(unittest.TestCase):
    def setUp(self):
        # 所有写入都在临时目录。真实仓库中的作业集和索引不参与测试。
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.jobs = self.root / "jobs"
        self.jobs.mkdir()
        for obj, key, value in (
            (joblib, "ROOT", tmp.name), (dev_server, "ROOT", tmp.name),
            (joblib, "JOBS_DIR", str(self.jobs)),
            (joblib, "INDEX_FILE", str(self.root / "index.json")),
            (joblib, "git_last_commit_time", lambda path: None),
        ):
            change = patch.object(obj, key, value)
            change.start()
            self.addCleanup(change.stop)

    def item(self, name, code, **options):
        data = {"name": name, "code": code, "tables": [{"levels": [1, 3]}]}
        content = base64.b64encode(json.dumps(data).encode()).decode()
        return {"job": name, "content_b64": content, **options}

    def test_mixed_upload_and_legacy_groups(self):
        old = self.jobs / "旧阵型"
        old.mkdir()
        (old / "_group.json").write_text('{"name":"旧阵型"}', encoding="utf-8")
        note = "第一行\n" + "说明" * 120
        dev_server.api_upload({
            "group": "新阵型", "date": "2026-10-03", "author": "甲",
            "items": [
                self.item("普通文件", "a"),
                self.item("作业甲", "b", group="旧阵型", author="乙、丙", note=note, date="2026-10-01"),
                self.item("作业乙", "c", group="旧阵型", author=""),
                self.item("单独作业", "d", group=""),
            ],
        })
        entries = {j["id"]: j for j in joblib.load_json_file(joblib.INDEX_FILE)["jobs"]}
        self.assertEqual(set(entries), {"g新阵型/普通文件", "旧阵型/作业甲", "旧阵型/作业乙", "单独作业"})
        self.assertEqual(entries["旧阵型/作业乙"]["author"], "")
        self.assertEqual(entries["g新阵型/普通文件"]["author"], "甲")
        v = entries["旧阵型/作业甲"]["versions"][0]
        self.assertEqual((v["date"], v["authors"], v["note"]), ("2026-10-01", ["乙", "丙"], note))
        dev_server.api_set_group_meta({"group": "旧阵型", "name": "", "desc": ""})
        self.assertTrue(joblib.find_job("旧阵型", "作业甲"))
        dev_server.api_rename_group({"group": "旧阵型", "to": "改名"})
        self.assertEqual(joblib.read_group_meta("g改名")["name"], "改名")

    def test_invalid_bundle_does_not_partially_publish(self):
        bundle = self.root / "test.bundle.json"
        items = [self.item("作业甲", "same"), self.item("作业乙", "same")]
        bundle.write_text(json.dumps({"format": joblib.BUNDLE_FORMAT, "items": items}), encoding="utf-8")
        count, errors = apply_inbox.apply_bundle(bundle)
        self.assertTrue(errors)
        self.assertEqual(count, 0)
        with self.assertRaises(dev_server.ApiError):
            dev_server.api_upload({"items": items})
        self.assertEqual(list(self.jobs.iterdir()), [])

    def test_clearing_note_preserves_text_job_and_legacy_notes(self):
        original = '{"name":"测试","tables":[]}'
        version = self.jobs / "测试" / "2026-12-01"
        version.mkdir(parents=True)
        body = version / "更新版.txt"
        body.write_text(original, encoding="utf-8")
        for name in ("说明.txt", "备注.txt", "作者.txt"):
            (version / name).write_text("旧内容", encoding="utf-8")
        dev_server.api_version_meta({"file": joblib.rel_path(body), "author": "", "note": ""})
        self.assertEqual(body.read_text(encoding="utf-8"), original)
        self.assertTrue((version / "备注.txt").exists())
        self.assertEqual(joblib.scan_jobs()[0]["versions"][0]["note"], "")

    def test_same_day_versions_sort_numerically(self):
        for i in range(1, 12):
            joblib.place_version("", "样例", "2026-12-01", "a.json", json.dumps({"code": str(i)}))
        versions = build_index.build_index()["jobs"][0]["versions"]
        self.assertEqual([v["code"] for v in versions], [str(n) for n in range(11, 0, -1)])

    def test_card_matches_detail(self):
        plant = {"type": "plant", "label": "向日葵"}
        table = {"boardEarly": [[[plant]]], "cover": {"picks": [2, 5, 9]},
                 "plant_notes": {"向日葵": {"costume": False}}}
        job = {"plant_notes": {"向日葵": {"costume": True}, "未出场": {"costume": True}},
               "tables": [{"from_level": 1, "to_level": 3, "endType": "loops", "endLoopCount": 0}, table]}
        card = joblib.job_fields(job)
        self.assertEqual(card["plants"], ["向日葵"])
        self.assertNotIn("levels", card["coverage"][0])
        self.assertEqual(card["coverage"][1]["levels"], [2, 5, 9])
        self.assertEqual(card["end_desc"], "循环×0收尾")
        self.assertEqual(card["costume"], "none")
        table["plant_notes"].clear()
        self.assertEqual(joblib.job_fields(job)["costume"], "required")


if __name__ == "__main__":
    unittest.main()
