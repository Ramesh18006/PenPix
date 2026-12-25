"""Unit and integration tests for PenPix UI_Design upgrades."""

import base64
import json
import os
import re
import sys
import tempfile
import unittest
from datetime import datetime
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from PIL import Image

UI_DIR = Path(__file__).resolve().parent.parent
if str(UI_DIR) not in sys.path:
    sys.path.insert(0, str(UI_DIR))

import db as penpix_db
import step5_sketch_to_ui as pipeline
import app as penpix_app


class TestProjectNamingAndThumbnails(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.tmp_path = Path(self.tmp.name)

        self.orig_db_path = penpix_db.DB_PATH
        self.orig_neon_flag = penpix_db._NEON_UNREACHABLE
        self.orig_sess_dir = penpix_app.SESSION_DIR

        penpix_db.DB_PATH = str(self.tmp_path / "test_penpix.db")
        penpix_db._NEON_UNREACHABLE = True
        penpix_db.init_db()
        penpix_app.SESSION_DIR = self.tmp_path / "sessions"
        penpix_app.SESSION_DIR.mkdir(parents=True, exist_ok=True)

        self.user = penpix_db.create_email_user("Tester", "tester@example.com", "hash123")
        penpix_app.app.config["TESTING"] = True
        self.client = penpix_app.app.test_client()
        with self.client.session_transaction() as sess:
            sess["user_id"] = self.user["id"]
            sess["user_name"] = self.user["name"]
            sess["user_email"] = self.user["email"]

    def tearDown(self):
        penpix_db.DB_PATH = self.orig_db_path
        penpix_db._NEON_UNREACHABLE = self.orig_neon_flag
        penpix_app.SESSION_DIR = self.orig_sess_dir
        self.tmp.cleanup()

    def test_infer_project_name_offline_topic_and_date(self):
        html_code = """<!DOCTYPE html><html><head><title>DrawX Generated UI</title></head>
        <body><h1>Artisan Espresso & Latte Bar</h1><button>Order Coffee</button></body></html>"""
        components = [
            {"id": 1, "type": "heading", "text": "Espresso Menu"},
            {"id": 2, "type": "button", "text": "Order Now"},
        ]
        fixed_date = datetime(2026, 12, 25)
        with patch.object(pipeline, "get_gemini_client", return_value=None):
            name = pipeline.infer_project_name(html_code, components, now=fixed_date)
        self.assertEqual(name, "coffee25122026")

    def test_infer_project_name_with_gemini_response(self):
        class FakeResp:
            text = '{"topic": "Portfolio!"}'

        class FakeModels:
            def generate_content(self, **kwargs):
                return FakeResp()

        class FakeClient:
            models = FakeModels()

        fixed_date = datetime(2026, 12, 25)
        with patch.object(pipeline, "get_gemini_client", return_value=FakeClient()):
            name = pipeline.infer_project_name(
                "<html><body><h1>My Work</h1></body></html>",
                [{"type": "heading", "text": "Portfolio"}],
                now=fixed_date,
            )
        self.assertEqual(name, "portfolio25122026")

    def test_analyze_run_saves_inferred_name_and_jpeg_fallback_when_cloud_lite(self):
        sid = "test1234"
        sess_dir = penpix_app.get_session_dir(sid)
        sketch_path = sess_dir / "sketch.png"
        Image.new("RGB", (800, 600), (245, 240, 230)).save(sketch_path)

        with open(sess_dir / "meta.json", "w", encoding="utf-8") as f:
            json.dump({
                "session_id": sid,
                "sketch_path": str(sketch_path),
                "ocr_mode": "auto",
                "confidence": 0.2,
                "original_name": "IMG_20261225.png",
                "created_at": "2026-12-25T10:00:00",
                "status": "uploaded",
            }, f)

        sample_html = "<!DOCTYPE html><html><body><h1>Coffee Shop</h1></body></html>"
        sample_dets = [{"id": 1, "type": "heading", "text": "Coffee Shop", "box": [10, 10, 200, 50], "confidence": 0.9, "source": "Gemini+OCR"}]
        annotated = Image.new("RGB", (800, 600), (255, 255, 255))

        expected_date = datetime.now().strftime("%d%m%Y")
        with patch.object(pipeline, "auto_orient_sketch", return_value=(annotated, 0)), \
             patch.object(pipeline, "detect_ui_components", return_value=(annotated, [])), \
             patch.object(pipeline, "read_handwriting_and_refine", return_value=(annotated, sample_dets, "ok")), \
             patch.object(pipeline, "generate_html_from_components", return_value=(sample_html, "ok")), \
             patch.object(pipeline, "get_gemini_client", return_value=None), \
             patch.object(penpix_app, "render_ui_screenshot", return_value=False):

            resp = self.client.post("/analyze/run", data={"session_id": sid}, follow_redirects=False)
            self.assertEqual(resp.status_code, 302)
            self.assertIn(f"/results/{sid}", resp.headers["Location"])

        projects = penpix_db.get_user_projects(self.user["id"])
        self.assertEqual(len(projects), 1)
        proj = projects[0]
        self.assertEqual(proj["name"], f"coffee{expected_date}")
        self.assertFalse(proj["name"].startswith("Sketch"))

        full_proj = penpix_db.get_project(proj["id"])
        raw_b64 = base64.b64decode(full_proj["ui_design_b64"])
        self.assertTrue(raw_b64.startswith(b"\xff\xd8\xff"))
        with Image.open(BytesIO(raw_b64)) as thumb:
            self.assertLessEqual(max(thumb.size), 360)

        # Simulate ephemeral disk wiped on Render, preview route must still serve JPEG
        os.remove(full_proj["preview_path"])
        img_resp = self.client.get(f"/project-image/{proj['id']}/preview")
        self.assertEqual(img_resp.status_code, 200)
        self.assertEqual(img_resp.mimetype, "image/jpeg")

        # Simulate full session directory wipe & DB restore
        for p in sess_dir.iterdir():
            p.unlink()
        sess_dir.rmdir()

        res_resp = self.client.get(f"/results/{proj['id']}")
        self.assertEqual(res_resp.status_code, 200)
        html_body = res_resp.get_data(as_text=True)
        self.assertIn(f"coffee{expected_date}", html_body)
        self.assertFalse((sess_dir / "ui_design.png").exists())

    def test_templates_and_assets_have_required_upgrades(self):
        # Create a sample project so sidebar renders thumbnail HTML
        pid = penpix_db.save_project(
            user_id=self.user["id"],
            session_id="abc12345",
            name="coffee25122026",
            preview_path="/missing/file.jpg",
            html_code="<!DOCTYPE html><html><body><h1>Hi</h1></body></html>",
            detections_json="[]",
            ui_design_b64="",
        )

        home_resp = self.client.get("/")
        self.assertEqual(home_resp.status_code, 200)
        home_html = home_resp.get_data(as_text=True)

        results_resp = self.client.get(f"/results/{pid}")
        self.assertEqual(results_resp.status_code, 200)
        results_html = results_resp.get_data(as_text=True)

        for page_html in (home_html, results_html):
            self.assertIn("onerror=", page_html)
            self.assertIn("project-thumb-placeholder", page_html)
            self.assertIn("coffee25122026", page_html)
            for token in (
                'id="app-sidebar"',
                'id="sidebar-toggle-btn"',
                'id="sidebar-close-btn"',
                'id="sidebar-backdrop"',
                'class="mobile-topbar"',
                '+ New Chat',
                'class="logo-link"',
            ):
                self.assertIn(token, page_html)

        # Desktop input does not have capture attribute; mobile camera input does
        sketch_input_match = re.search(r'<input[^>]*id="sketch-input"[^>]*>', home_html, re.DOTALL)
        self.assertIsNotNone(sketch_input_match)
        self.assertNotIn("capture=", sketch_input_match.group(0))

        cam_input_match = re.search(r'<input[^>]*id="camera-input"[^>]*>', home_html, re.DOTALL)
        self.assertIsNotNone(cam_input_match)
        self.assertIn('capture="environment"', cam_input_match.group(0))
        self.assertNotIn(" hidden", cam_input_match.group(0))

        # Permission modal, live camera modal, crop/rotate editor buttons present on home page
        for token in (
            'id="mobile-permission-modal"',
            'id="permission-allow-btn"',
            'id="permission-deny-btn"',
            'id="live-camera-modal"',
            'id="camera-video"',
            'id="camera-snap-btn"',
            'id="native-camera-label"',
            'id="photo-editor-modal"',
            'id="editor-canvas"',
            'id="rotate-left-btn"',
            'id="rotate-right-btn"',
            'id="use-photo-btn"',
            'Use Photo',
            'id="retake-photo-btn"',
            'Retake',
        ):
            self.assertIn(token, home_html)

        css_text = (UI_DIR / "static" / "css" / "style.css").read_text(encoding="utf-8")
        self.assertNotIn(".sidebar { display: none; }", css_text)
        self.assertIn("@media (max-width: 760px)", css_text)
        self.assertIn(".sidebar.open", css_text)
        self.assertIn(".project-list::-webkit-scrollbar", css_text)


if __name__ == "__main__":
    unittest.main()
