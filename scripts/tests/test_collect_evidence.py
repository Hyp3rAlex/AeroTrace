import json
import pathlib
import sys
import tempfile
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import collect_evidence as ce  # noqa: E402

SHA = "a" * 40


class CollectEvidence(unittest.TestCase):
    def setUp(self):
        self._dir = tempfile.TemporaryDirectory()
        self.dir = pathlib.Path(self._dir.name)
        self.addCleanup(self._dir.cleanup)

    def write(self, name, text):
        path = self.dir / name
        path.write_text(text)
        return path

    def run_collect(self, *extra):
        return ce.collect(ce.parser().parse_args(["--commit", SHA, "--out", "unused", "--root", str(self.dir), *extra]))

    def stage(self, evidence, name):
        return next(s for s in evidence["stages"] if s["stage"] == name)

    def test_counts_failures_errors_and_skips(self):
        self.write("TEST-a.xml", """<testsuite name="A" tests="4" failures="1" errors="1" skipped="1" time="1.5">
            <testcase classname="x.A" name="ok" time="0.5"/><testcase classname="x.A" name="bad"><failure message="expected 1">trace</failure></testcase>
            <testcase classname="x.A" name="boom"><error message="NPE"/></testcase><testcase classname="x.A" name="later"><skipped/></testcase></testsuite>""")
        evidence = self.run_collect("--backend-unit", str(self.dir))
        self.assertEqual([t["status"] for t in evidence["suites"][0]["tests"]], ["PASSED", "FAILED", "ERROR", "SKIPPED"])
        self.assertEqual(self.stage(evidence, "UNIT_TESTS")["status"], "FAILED")
        self.assertEqual(self.stage(evidence, "UNIT_TESTS")["detail"], "2 of 4 tests failed")

    def test_nested_totals_are_not_counted_twice(self):
        path = self.write("e2e.xml", """<testsuites tests="2"><testsuite name="a.spec.ts" tests="1"><testcase classname="a.spec.ts" name="one"/></testsuite>
            <testsuite name="b.spec.ts" tests="1"><testcase classname="b.spec.ts" name="two"/></testsuite></testsuites>""")
        self.assertEqual(sum(len(s["tests"]) for s in self.run_collect("--e2e", str(path))["suites"]), 2)

    def test_refuses_counts_that_do_not_match(self):
        path = self.write("r.xml", '<testsuite name="A" tests="5"><testcase classname="A" name="ok"/></testsuite>')
        with self.assertRaisesRegex(ce.EvidenceError, "declares tests=5 but contains 1"):
            self.run_collect("--frontend", str(path))

    def test_refuses_malformed_foreign_and_entity_xml(self):
        for text, reason in (("<testsuite>", "not well-formed"), ("<html/>", "expected a JUnit report"),
                             ('<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><testsuite name="&e;"/>', "entity")):
            with self.subTest(reason), self.assertRaisesRegex(ce.EvidenceError, reason):
                self.run_collect("--frontend", str(self.write("r.xml", text)))

    def test_refuses_oversized_report(self):
        path = self.write("r.xml", "<testsuite/>")
        limit, ce.MAX_REPORT_BYTES = ce.MAX_REPORT_BYTES, 5
        self.addCleanup(setattr, ce, "MAX_REPORT_BYTES", limit)
        with self.assertRaisesRegex(ce.EvidenceError, "larger than"):
            self.run_collect("--frontend", str(path))

    def test_missing_report_is_never_a_pass(self):
        evidence = self.run_collect("--stage", "E2E_TESTS=success", "--stage", "BUILD=success:1200")
        self.assertEqual(self.stage(evidence, "E2E_TESTS")["status"], "NOT_RUN")
        self.assertEqual(self.stage(evidence, "BUILD"), {"stage": "BUILD", "status": "PASSED", "durationMs": 1200, "detail": None})
        self.assertEqual(self.stage(evidence, "RELEASE")["status"], "NOT_RUN")
        self.assertEqual(evidence["coverage"], [])

    def test_failed_command_wins_over_passing_tests(self):
        path = self.write("r.xml", '<testsuite name="A" tests="1"><testcase classname="A" name="ok"/></testsuite>')
        evidence = self.run_collect("--frontend", str(path), "--stage", "FRONTEND_TESTS=failure")
        self.assertEqual(self.stage(evidence, "FRONTEND_TESTS")["status"], "FAILED")

    def test_coverage_uses_report_totals_only(self):
        path = self.write("jacoco.xml", """<!DOCTYPE report PUBLIC "-//JACOCO//DTD Report 1.1//EN" "report.dtd"><report name="x">
            <package name="p"><counter type="LINE" missed="1" covered="1"/></package>
            <counter type="LINE" missed="17" covered="603"/><counter type="BRANCH" missed="18" covered="139"/><counter type="METHOD" missed="1" covered="1"/></report>""")
        self.assertEqual(self.run_collect("--jacoco", str(path))["coverage"], [
            {"scope": "BACKEND", "metric": "LINE", "covered": 603, "total": 620}, {"scope": "BACKEND", "metric": "BRANCH", "covered": 139, "total": 157}])

    def test_gate_minimums_come_from_the_pom_of_this_commit(self):
        jacoco = self.write("jacoco.xml", """<report name="x"><counter type="LINE" missed="17" covered="603"/>
            <counter type="BRANCH" missed="18" covered="139"/></report>""")
        pom = self.write("pom.xml", """<project xmlns="http://maven.apache.org/POM/4.0.0"><build><plugins><plugin><executions>
            <execution><id>report</id></execution>
            <execution><id>gate</id><configuration><rules><rule><element>BUNDLE</element><limits>
              <limit><counter>LINE</counter><value>COVEREDRATIO</value><minimum>0.80</minimum></limit>
              <limit><counter>BRANCH</counter><value>COVEREDRATIO</value><minimum>0.65</minimum></limit>
              <limit><counter>METHOD</counter><value>COVEREDRATIO</value><minimum>0.99</minimum></limit>
            </limits></rule><rule><element>CLASS</element><limits>
              <limit><counter>LINE</counter><value>COVEREDRATIO</value><minimum>0.10</minimum></limit>
            </limits></rule></rules></configuration></execution></executions></plugin></plugins></build></project>""")
        coverage = self.run_collect("--jacoco", str(jacoco), "--gate", str(pom))["coverage"]
        self.assertEqual([(c["metric"], c["minimum"]) for c in coverage], [("LINE", 0.8), ("BRANCH", 0.65)])

    def test_a_pom_without_the_gate_is_refused(self):
        jacoco = self.write("jacoco.xml", """<report name="x"><counter type="LINE" missed="1" covered="3"/></report>""")
        pom = self.write("pom.xml", """<project xmlns="http://maven.apache.org/POM/4.0.0"><build/></project>""")
        with self.assertRaisesRegex(ce.EvidenceError, "no JaCoCo check"):
            self.run_collect("--jacoco", str(jacoco), "--gate", str(pom))

    def test_parameterised_repetitions_share_a_stable_key(self):
        path = self.write("TEST-p.xml", """<testsuite name="P" tests="2"><testcase classname="x.P" name="limits(BigDecimal, Outcome)[1]"/>
            <testcase classname="x.P" name="limits(BigDecimal, Outcome)[2]"/></testsuite>""")
        keys = {t["key"] for t in self.run_collect("--backend-unit", str(path))["suites"][0]["tests"]}
        self.assertEqual(keys, {"backend:x.P#limits"})

    def test_messages_lose_colours_paths_and_credentials(self):
        text = ce.clean_message(f"\x1b[31mfailed\x1b[0m at {self.dir}/src/a.ts and /home/someone/lib/b.js token=abc123 " + "x" * 3000, self.dir)
        self.assertNotIn("\x1b", text)
        self.assertNotIn("someone", text)
        self.assertNotIn("abc123", text)
        self.assertIn("src/a.ts", text)
        self.assertLessEqual(len(text), ce.MAX_MESSAGE)

    def test_command_line_reports_refusal_and_writes_nothing(self):
        out = self.dir / "out.json"
        self.assertEqual(ce.main(["--commit", "short", "--out", str(out)]), 2)
        self.assertFalse(out.exists())
        self.assertEqual(ce.main(["--commit", SHA, "--out", str(out)]), 0)
        self.assertEqual(json.loads(out.read_text())["schema"], ce.SCHEMA)


if __name__ == "__main__":
    unittest.main()
