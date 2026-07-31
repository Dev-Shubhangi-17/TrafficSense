"""
Smart City Edge Processor — YOLOv8 Traffic Analyzer
────────────────────────────────────────────────────
Complete Clean Rebuild:
  1. Resolves video source (active_feed.mp4 or master_cctv_2min.mp4).
  2. Runs YOLOv8 inference (yolov8n.pt) at 640x360 resolution.
  3. Uses confidence threshold of 0.20.
  4. Draws green bounding boxes around vehicles.
  5. Sends live telemetry (vehicles, average speed, queue length) to 127.0.0.1:8000.
  6. Gracefully loops the video feed continuously.
"""

import cv2
import numpy as np
import time
import requests
import sys
import argparse
import os

# API endpoints
API_BASE     = "http://127.0.0.1:8000"
API_URL      = f"{API_BASE}/api/traffic/update"
LOGIN_URL    = f"{API_BASE}/api/auth/login"
COMPLETE_URL = f"{API_BASE}/api/video/complete"
INCIDENT_URL = f"{API_BASE}/api/traffic/incident"

# Corridor settings
CORRIDOR_SOURCE = "A"
CORRIDOR_TARGET = "B"

# Global session authentication
TOKEN = None
VIDEO_ID = None

def get_auth_token(retries: int = 5) -> bool:
    global TOKEN
    for attempt in range(1, retries + 1):
        try:
            r = requests.post(
                LOGIN_URL,
                json={"username": "admin", "password": "admin123"},
                timeout=4,
            )
            if r.status_code == 200:
                TOKEN = r.json().get("access_token")
                print("[EDGE AUTH] ✔ Session token acquired.")
                return True
            print(f"[EDGE AUTH] Login failed ({r.status_code}) — attempt {attempt}/{retries}")
        except Exception as exc:
            print(f"[EDGE AUTH] Backend unreachable (attempt {attempt}/{retries}): {exc}")
        time.sleep(1.5)
    return False

def send_frame(img):
    global TOKEN
    if not TOKEN:
        return
    try:
        _, jpeg_buf = cv2.imencode('.jpg', img, [int(cv2.IMWRITE_JPEG_QUALITY), 65])
        jpeg_bytes = jpeg_buf.tobytes()
        requests.post(
            f"{API_BASE}/api/video/upload-frame",
            files={"file": ("frame.jpg", jpeg_bytes, "image/jpeg")},
            headers={"Authorization": f"Bearer {TOKEN}"},
            timeout=1
        )
    except Exception:
        pass

def send_payload(source, target, count, speed, queue, is_emergency=False):
    global TOKEN, VIDEO_ID
    if not TOKEN:
        get_auth_token()
    payload = {
        "video_id": int(VIDEO_ID) if VIDEO_ID else 1,
        "source": source,
        "target": target,
        "vehicle_count": int(count),
        "average_speed_kmh": float(speed),
        "queue_length": int(queue),
        "is_emergency": bool(is_emergency),
    }
    headers = {"Authorization": f"Bearer {TOKEN}"} if TOKEN else {}
    try:
        r = requests.post(API_URL, json=payload, headers=headers, timeout=2)
        if r.status_code == 200:
            print(f"[EDGE → API] Telemetry sent: {source}→{target} | Count: {count} | Queue: {queue}")
        elif r.status_code == 401:
            TOKEN = None
    except Exception:
        pass

# YOLO module import fallback
YOLO_AVAILABLE = False
try:
    from ultralytics import YOLO
    YOLO_AVAILABLE = True
except ImportError:
    print("[EDGE] 'ultralytics' library not installed — falling back to simulation mode.")

def run_yolo_processor(video_path: str):
    print("[YOLO Mode] Initializing yolov8n.pt...")
    try:
        model = YOLO("yolov8n.pt")
    except Exception as exc:
        print(f"[YOLO Mode] ✗ Failed to load model: {exc} — running simulation instead.")
        run_simulated_processor()
        return

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        print(f"[YOLO Mode] ✗ Cannot open video: {video_path}")
        return

    # COCO Class IDs for road vehicles
    vehicle_classes = {2: 'Car', 3: 'Moto', 5: 'Bus', 7: 'Truck'}
    last_post_time = time.time()
    frame_count = 0
    cached_detections = []

    print(f"[YOLO Mode] Processing video source: {video_path}")

    while True:
        ret, frame = cap.read()
        if not ret:
            # Loop the video continuously
            cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
            ret, frame = cap.read()
            if not ret:
                time.sleep(0.5)
                continue

        frame_count += 1
        frame = cv2.resize(frame, (640, 360))

        # Run inference every 3 frames for optimization
        if frame_count == 1 or frame_count % 3 == 0:
            try:
                results = model(frame, verbose=False, imgsz=640, conf=0.20)
                cached_detections = []
                for result in results:
                    for box in result.boxes:
                        cls_id = int(box.cls[0])
                        conf = float(box.conf[0])
                        if cls_id in vehicle_classes:
                            x1, y1, x2, y2 = map(int, box.xyxy[0])
                            cached_detections.append((x1, y1, x2, y2, cls_id, conf))
            except Exception as exc:
                print(f"[YOLO Mode] Inference error: {exc}")

        # Bounding box drawing (vehicles are boxed in GREEN)
        for x1, y1, x2, y2, cls_id, conf in cached_detections:
            cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 255, 0), 2)
            label = f"{vehicle_classes.get(cls_id, 'Vehicle')} {conf:.2f}"
            cv2.putText(frame, label, (x1, y1 - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 255, 0), 1)

        # Telemetry calculations
        vehicle_count = len(cached_detections)
        queue_length = sum(1 for (x1, y1, x2, y2, _, _) in cached_detections if (y2 - y1) > 80) # queue heuristic
        avg_speed = max(15.0, 50.0 - vehicle_count * 2.5)

        # Draw Telemetry HUD
        hud_text = f"Vehicles: {vehicle_count}  Queue: {queue_length}  Speed: {avg_speed:.1f} km/h"
        cv2.rectangle(frame, (0, 0), (640, 25), (0, 0, 0), -1)
        cv2.putText(frame, hud_text, (10, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 255, 0), 1)

        # Send telemetry payload to backend every second
        if time.time() - last_post_time >= 1.0:
            send_payload(CORRIDOR_SOURCE, CORRIDOR_TARGET, vehicle_count, avg_speed, queue_length)
            print(f"[DETECTOR] Detections found in frame {frame_count}: {vehicle_count} vehicles")
            last_post_time = time.time()

        # Send JPEG frame bytes to backend
        send_frame(frame)

        # Headless-safe waitKey
        try:
            cv2.imshow("Smart City YOLO Analyzer", frame)
            if cv2.waitKey(30) & 0xFF == ord('q'):
                break
        except Exception:
            time.sleep(0.03)

    cap.release()
    try:
        cv2.destroyAllWindows()
    except Exception:
        pass

def run_simulated_processor():
    print("[SIM Mode] Starting Synthetic Traffic Generator...")
    last_post_time = time.time()
    vehicle_count = 10
    iteration = 0

    while True:
        vehicle_count = max(0, min(80, vehicle_count + np.random.randint(-3, 4)))
        queue_length = int(vehicle_count * np.random.uniform(0.1, 0.4))
        avg_speed = max(5.0, 60.0 - vehicle_count * 0.6)

        # Generate fake frame bytes
        img = np.zeros((360, 640, 3), dtype=np.uint8)
        cv2.putText(img, "YOLOv8 SIMULATION MODE", (180, 50), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
        cv2.putText(img, f"Vehicles: {vehicle_count}", (100, 150), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)
        cv2.putText(img, f"Queue   : {queue_length}", (100, 200), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)
        cv2.putText(img, f"Speed   : {avg_speed:.1f} km/h", (100, 250), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)

        send_frame(img)

        if time.time() - last_post_time >= 1.0:
            send_payload(CORRIDOR_SOURCE, CORRIDOR_TARGET, vehicle_count, avg_speed, queue_length)
            last_post_time = time.time()
            iteration += 1

        try:
            cv2.imshow("Smart City YOLO Analyzer", img)
            if cv2.waitKey(30) & 0xFF == ord('q'):
                break
        except Exception:
            time.sleep(0.03)

    try:
        cv2.destroyAllWindows()
    except Exception:
        pass

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Smart City Edge Processor")
    parser.add_argument("--video_id", type=int, default=1)
    parser.add_argument("--video_path", type=str, default="")
    args = parser.parse_args()

    VIDEO_ID = args.video_id
    get_auth_token()

    # Determine video feed file path
    script_dir = os.path.dirname(os.path.abspath(__file__))
    video_path = args.video_path if args.video_path else os.path.join(script_dir, "active_feed.mp4")

    # Fallback to master_cctv_2min.mp4 if no active feed is available
    if not os.path.exists(video_path):
        video_path = os.path.join(script_dir, "master_cctv_2min.mp4")

    if not os.path.exists(video_path):
        print(f"[EDGE ERROR] No video files found at {video_path}. Starting in simulation mode.")
        run_simulated_processor()
    else:
        if YOLO_AVAILABLE:
            run_yolo_processor(video_path)
        else:
            run_simulated_processor()
