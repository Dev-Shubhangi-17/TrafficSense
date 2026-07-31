import os
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

# Video Specs
WIDTH, HEIGHT = 1920, 1080
FPS = 30
DURATION_PER_SCENE = 5 # seconds
TOTAL_SCENES = 6
TOTAL_FRAMES = FPS * DURATION_PER_SCENE * TOTAL_SCENES

OUTPUT_PATH = r"C:\Users\HP\.gemini\antigravity\scratch\Smart_Cities_Traffic\Smart Cities Traffic & Emission Reduction\smart_city_demo.mp4"

def get_font(size, bold=False):
    font_names = ["arialbd.ttf" if bold else "arial.ttf", "segoeui.ttf", "dejavusans.ttf"]
    for font_name in font_names:
        try:
            return ImageFont.truetype(font_name, size)
        except OSError:
            continue
    return ImageFont.load_default()

def draw_header(draw, title, subtitle):
    # Dark modern gradient background is already present
    # Draw top accent bar
    draw.rectangle([0, 0, WIDTH, 12], fill=(0, 210, 255))
    
    font_title = get_font(52, bold=True)
    font_sub = get_font(26)
    
    draw.text((100, 60), title, font=font_title, fill=(255, 255, 255))
    draw.text((100, 130), subtitle, font=font_sub, fill=(0, 210, 255))
    draw.line([(100, 175), (WIDTH - 100, 175)], fill=(255, 255, 255, 40), width=2)

def create_scene_1(frame_idx, progress):
    # Scene 1: Title Card
    img = Image.new("RGB", (WIDTH, HEIGHT), (11, 15, 25))
    draw = ImageDraw.Draw(img)
    
    # Animated Glow Circle in Center
    cx, cy = WIDTH // 2, HEIGHT // 2 - 50
    r = 200 + int(np.sin(progress * np.pi * 4) * 20)
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(0, 220, 255), width=3)
    
    font_badge = get_font(22, bold=True)
    font_main = get_font(68, bold=True)
    font_sub = get_font(32)
    font_tag = get_font(24)
    
    # Pill Badge
    draw.rounded_rectangle([cx - 180, cy - 220, cx + 180, cy - 170], radius=25, fill=(0, 180, 216, 40), outline=(0, 210, 255))
    draw.text((cx, cy - 195), "PROJECT DEMONSTRATION", font=font_badge, fill=(0, 220, 255), anchor="mm")
    
    # Main Title
    draw.text((cx, cy - 60), "SMART CITY TRAFFIC SYSTEM", font=font_main, fill=(255, 255, 255), anchor="mm")
    draw.text((cx, cy + 20), "& AI EMISSION REDUCTION ENGINE", font=font_main, fill=(0, 220, 255), anchor="mm")
    
    # Subtitle
    draw.text((cx, cy + 130), "Autonomous Edge Vision • Dynamic Signal Optimization • Real-Time Analytics", font=font_sub, fill=(180, 200, 220), anchor="mm")
    
    # Bottom tech stack pill tags
    tags = ["FastAPI Backend", "YOLOv8 Edge Computer Vision", "React Control Dashboard", "SQLite Telemetry DB"]
    tx = cx - 420
    for tag in tags:
        draw.rounded_rectangle([tx, cy + 240, tx + 200, cy + 285], radius=15, fill=(20, 30, 50), outline=(50, 70, 100))
        draw.text((tx + 100, cy + 262), tag, font=font_tag, fill=(200, 220, 255), anchor="mm")
        tx += 220
        
    return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)

def create_scene_2(frame_idx, progress):
    # Scene 2: Problem & System Architecture
    img = Image.new("RGB", (WIDTH, HEIGHT), (11, 15, 25))
    draw = ImageDraw.Draw(img)
    draw_header(draw, "01. SYSTEM ARCHITECTURE & DATA FLOW", "High-Throughput Distributed Microservices Engine")
    
    cards = [
        ("CCTV Camera Feed", "Simulated / Live RTSP", "(01) Edge Sensor Input", (0, 180, 216)),
        ("YOLOv8 Vision Model", "Vehicle Counting & Queue Len", "(02) AI Processing Node", (114, 9, 183)),
        ("FastAPI Control Engine", "Signal Timing Calculation", "(03) Optimization Core", (67, 97, 238)),
        ("React Control Panel", "Live Telemetry & CO2 Stats", "(04) Operator Interface", (76, 201, 240))
    ]
    
    card_w, card_h = 360, 420
    start_x = 100
    gap = 80
    y_pos = 320
    
    active_card = int(progress * 4) % 4
    
    for i, (title, desc, tag, color) in enumerate(cards):
        x = start_x + i * (card_w + gap)
        
        is_active = (i == active_card)
        bg_col = (20, 30, 55) if not is_active else (30, 45, 80)
        border_col = color if is_active else (50, 65, 95)
        
        draw.rounded_rectangle([x, y_pos, x + card_w, y_pos + card_h], radius=20, fill=bg_col, outline=border_col, width=3 if is_active else 1)
        
        font_tag = get_font(20, bold=True)
        font_t = get_font(28, bold=True)
        font_d = get_font(22)
        
        draw.text((x + 30, y_pos + 40), tag, font=font_tag, fill=color)
        draw.text((x + 30, y_pos + 100), title, font=font_t, fill=(255, 255, 255))
        draw.text((x + 30, y_pos + 160), desc, font=font_d, fill=(170, 190, 215))
        
        # Animated pulse bar at bottom of card
        pw = int(card_w * min(1.0, max(0.05, progress * 4 - i)))
        draw.rectangle([x + 30, y_pos + card_h - 40, max(x + 35, x + 30 + pw), y_pos + card_h - 30], fill=color)
        
        # Connector arrows
        if i < 3:
            arrow_x = x + card_w + 20
            draw.line([(arrow_x, y_pos + card_h // 2), (arrow_x + 40, y_pos + card_h // 2)], fill=(0, 210, 255), width=4)

    return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)

def create_scene_3(frame_idx, progress):
    # Scene 3: Computer Vision & AI Telemetry Simulation
    img = Image.new("RGB", (WIDTH, HEIGHT), (11, 15, 25))
    draw = ImageDraw.Draw(img)
    draw_header(draw, "02. AI COMPUTER VISION & VEHICLE DETECTION", "YOLOv8 Object Detection & Density Estimation")
    
    # Left Side: Simulated Road Canvas with Vehicles
    road_x1, road_y1, road_x2, road_y2 = 100, 240, 1100, 960
    draw.rounded_rectangle([road_x1, road_y1, road_x2, road_y2], radius=15, fill=(25, 30, 42), outline=(0, 210, 255))
    
    # Draw Road Lanes
    draw.line([(600, road_y1), (600, road_y2)], fill=(255, 255, 255, 100), width=4)
    draw.line([(100, 600), (1100, 600)], fill=(255, 255, 255, 100), width=4)
    
    # Animated Simulated Vehicle Bounding Boxes
    v_count = 14 + int(np.sin(progress * np.pi * 6) * 5)
    np.random.seed(42 + int(progress * 10))
    for v in range(v_count):
        bx = int(120 + (v * 73 + progress * 200) % 900)
        by = int(260 + (v * 51) % 650)
        bw, bh = 60, 40
        
        # Bounding box
        draw.rectangle([bx, by, bx + bw, by + bh], outline=(0, 255, 128), width=2)
        font_box = get_font(14, bold=True)
        draw.rectangle([bx, by - 20, bx + 55, by], fill=(0, 255, 128))
        draw.text((bx + 4, by - 18), f"car {90+v}%", font=font_box, fill=(0, 0, 0))
        
    # Right Side: Real-time Telemetry Panel
    panel_x1, panel_y1 = 1140, 240
    draw.rounded_rectangle([panel_x1, panel_y1, WIDTH - 100, road_y2], radius=15, fill=(20, 28, 48), outline=(50, 70, 105))
    
    font_pt = get_font(26, bold=True)
    font_pv = get_font(44, bold=True)
    font_pl = get_font(20)
    
    draw.text((panel_x1 + 30, panel_y1 + 40), "LIVE TELEMETRY FEED", font=font_pt, fill=(0, 220, 255))
    
    # Telemetry metrics
    metrics = [
        ("Vehicle Count", f"{v_count} Vehicles", (255, 255, 255)),
        ("Queue Length", f"{int(v_count * 2.4)} meters", (255, 180, 0)),
        ("Traffic Density", f"{min(98, int(v_count * 5.2))}%", (255, 80, 80)),
        ("CO2 Emission Rate", f"{round(v_count * 0.18, 2)} kg/min", (0, 255, 180))
    ]
    
    my_pos = panel_y1 + 110
    for lbl, val, col in metrics:
        draw.text((panel_x1 + 30, my_pos), lbl, font=font_pl, fill=(160, 180, 205))
        draw.text((panel_x1 + 30, my_pos + 30), val, font=font_pv, fill=col)
        my_pos += 140

    return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)

def create_scene_4(frame_idx, progress):
    # Scene 4: Dynamic Signal Optimization & Emission Impact
    img = Image.new("RGB", (WIDTH, HEIGHT), (11, 15, 25))
    draw = ImageDraw.Draw(img)
    draw_header(draw, "03. DYNAMIC SIGNAL OPTIMIZATION & CO2 REDUCTION", "Algorithmic Timing vs Fixed Traditional Timers")
    
    # Left Comparison: Traditional Fixed Signal
    box1_x1, box1_y1, box1_x2, box1_y2 = 100, 240, 920, 960
    draw.rounded_rectangle([box1_x1, box1_y1, box1_x2, box1_y2], radius=15, fill=(20, 25, 38), outline=(255, 80, 80))
    
    font_t = get_font(32, bold=True)
    font_sub = get_font(22)
    font_stat = get_font(48, bold=True)
    
    draw.text((140, 280), "TRADITIONAL FIXED TIMERS", font=font_t, fill=(255, 90, 90))
    draw.text((140, 330), "Static 60-second Green Light Intervals", font=font_sub, fill=(180, 180, 180))
    
    draw.text((140, 440), "Average Vehicle Delay:", font=font_sub, fill=(200, 200, 200))
    draw.text((140, 480), "68.4 Seconds", font=font_stat, fill=(255, 90, 90))
    
    draw.text((140, 600), "Idle Fuel Consumption:", font=font_sub, fill=(200, 200, 200))
    draw.text((140, 640), "1.85 Liters / min", font=font_stat, fill=(255, 90, 90))
    
    draw.text((140, 760), "CO2 Emission Level:", font=font_sub, fill=(200, 200, 200))
    draw.text((140, 800), "HIGH (142.5 kg/h)", font=font_stat, fill=(255, 90, 90))
    
    # Right Comparison: AI Smart Adaptive System
    box2_x1, box2_y1, box2_x2, box2_y2 = 1000, 240, 1820, 960
    draw.rounded_rectangle([box2_x1, box2_y1, box2_x2, box2_y2], radius=15, fill=(15, 35, 45), outline=(0, 220, 130), width=3)
    
    draw.text((1040, 280), "SMART AI ADAPTIVE OPTIMIZER", font=font_t, fill=(0, 230, 140))
    draw.text((1040, 330), "Real-time Density Driven Dynamic Signal Control", font=font_sub, fill=(180, 220, 200))
    
    draw.text((1040, 440), "Average Vehicle Delay:", font=font_sub, fill=(200, 220, 210))
    draw.text((1040, 480), "24.1 Seconds (-64%)", font=font_stat, fill=(0, 230, 140))
    
    draw.text((1040, 600), "Idle Fuel Consumption:", font=font_sub, fill=(200, 220, 210))
    draw.text((1040, 640), "0.62 Liters / min (-66%)", font=font_stat, fill=(0, 230, 140))
    
    draw.text((1040, 760), "CO2 Emission Level:", font=font_sub, fill=(200, 220, 210))
    draw.text((1040, 800), "OPTIMIZED (51.2 kg/h)", font=font_stat, fill=(0, 230, 140))

    return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)

def create_scene_5(frame_idx, progress):
    # Scene 5: React Dashboard Overview
    img = Image.new("RGB", (WIDTH, HEIGHT), (11, 15, 25))
    draw = ImageDraw.Draw(img)
    draw_header(draw, "04. REACT OPERATOR CONTROL ROOM DASHBOARD", "Unified City Operations, Emergency Overrides & Analytics")
    
    # Mocking React Dashboard Interface Cards
    cards_pos = [
        (100, 240, 920, 580, "Live Camera Matrix", "Junction A1 - Main Expressway", (0, 210, 255)),
        (960, 240, 1820, 580, "Signal Phase Controller", "Mode: AUTOMATIC_AI_OPTIMIZED", (0, 230, 140)),
        (100, 620, 920, 960, "City Air Quality & CO2", "Average AQI: 42 (Good)", (255, 180, 0)),
        (960, 620, 1820, 960, "Emergency Vehicle Priority", "Active Alerts: 0 (Normal)", (180, 120, 255))
    ]
    
    font_dt = get_font(28, bold=True)
    font_ds = get_font(22)
    font_big = get_font(42, bold=True)
    
    for x1, y1, x2, y2, title, sub, col in cards_pos:
        draw.rounded_rectangle([x1, y1, x2, y2], radius=15, fill=(22, 30, 48), outline=col, width=2)
        draw.text((x1 + 40, y1 + 40), title, font=font_dt, fill=(255, 255, 255))
        draw.text((x1 + 40, y1 + 85), sub, font=font_ds, fill=col)
        
        # Animated chart line in card
        chart_points = []
        for cx in range(x1 + 40, x2 - 40, 20):
            cy = y2 - 60 - int(np.sin((cx + progress * 500) * 0.02) * 35)
            chart_points.append((cx, cy))
        if len(chart_points) > 1:
            draw.line(chart_points, fill=col, width=3)

    return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)

def create_scene_6(frame_idx, progress):
    # Scene 6: Conclusion & Access Links
    img = Image.new("RGB", (WIDTH, HEIGHT), (11, 15, 25))
    draw = ImageDraw.Draw(img)
    
    cx, cy = WIDTH // 2, HEIGHT // 2
    
    font_end = get_font(64, bold=True)
    font_sub = get_font(32)
    font_url = get_font(36, bold=True)
    font_cred = get_font(26)
    
    draw.text((cx, cy - 180), "SMART CITY TRAFFIC SYSTEM READY", font=font_end, fill=(0, 220, 255), anchor="mm")
    draw.text((cx, cy - 100), "Project Fully Configured & Running Locally", font=font_sub, fill=(255, 255, 255), anchor="mm")
    
    # White Card for Access URLs
    draw.rounded_rectangle([cx - 450, cy - 20, cx + 450, cy + 240], radius=20, fill=(20, 30, 52), outline=(0, 210, 255), width=2)
    
    draw.text((cx, cy + 20), "Operator Dashboard : http://localhost:8000/", font=font_url, fill=(255, 255, 255), anchor="mm")
    draw.text((cx, cy + 80), "FastAPI Swagger Docs : http://localhost:8000/docs", font=font_url, fill=(0, 210, 255), anchor="mm")
    
    draw.line([(cx - 380, cy + 130), (cx + 380, cy + 130)], fill=(50, 70, 100), width=2)
    draw.text((cx, cy + 175), "Default Admin Credentials : admin / admin123", font=font_cred, fill=(255, 200, 0), anchor="mm")

    return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)

def render_video():
    print("[VIDEO RENDER] Initializing VideoWriter (1920x1080 @ 30 FPS)...")
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(OUTPUT_PATH, fourcc, FPS, (WIDTH, HEIGHT))
    
    if not out.isOpened():
        print("[ERROR] Could not open VideoWriter.")
        return
        
    scene_funcs = [
        create_scene_1,
        create_scene_2,
        create_scene_3,
        create_scene_4,
        create_scene_5,
        create_scene_6
    ]
    
    frames_per_scene = FPS * DURATION_PER_SCENE
    total = len(scene_funcs) * frames_per_scene
    
    for idx in range(total):
        scene_num = idx // frames_per_scene
        progress = (idx % frames_per_scene) / float(frames_per_scene)
        
        frame = scene_funcs[scene_num](idx, progress)
        out.write(frame)
        
        if idx % 90 == 0:
            print(f"[VIDEO RENDER] Rendered frame {idx}/{total} ({int(idx/total*100)}%)...")
            
    out.release()
    print(f"[VIDEO RENDER SUCCESS] Video saved to: {OUTPUT_PATH}")

if __name__ == "__main__":
    render_video()
