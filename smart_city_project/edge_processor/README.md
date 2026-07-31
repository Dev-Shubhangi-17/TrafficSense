# Edge AI Traffic Processor

This module runs a YOLOv8 real-time vehicle detection and counting pipeline on video files or webcam streams. It calculates traffic density, counts waiting queues, estimates speed changes, and pushes this telemetry data to the central smart city FastAPI backend engine.

---

## Prerequisites
Ensure you have the required python dependencies installed:
```bash
pip install opencv-python-headless ultralytics numpy requests
```
*(Note: If you want to use the OpenCV GUI display window (`cv2.imshow`), you should install `opencv-python` instead of `opencv-python-headless`)*

---

## Running the Processor

1. **Place a video file** named `sample.mp4` in this directory (or pass your own file name as an argument).
2. **Start the FastAPI backend server** (listening at `http://localhost:8000/`).
3. **Execute the processor script**:
   ```bash
   python processor.py
   ```
   * Or specify a custom video path:
     ```bash
     python processor.py path/to/your_video.mp4
     ```
   * To close the processing window, press **'q'** on your keyboard with the window active.

---

## Fallback Simulation Mode
If the `ultralytics` package is not installed, or your local machine cannot load the neural network model `yolov8n.pt`, the script will **automatically boot into Simulation Mode**. 

This generates simulated traffic flows and visualizes them on a custom OpenCV canvas, continuing to update the backend API at `http://localhost:8000/` every second.
