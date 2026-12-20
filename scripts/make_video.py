"""Frames (+ optional sound) to an H.264 MP4 that plays everywhere.
python3 make_video.py FRAMES_DIR out.mp4 [--audio sound.wav] [--fps 24]"""
import argparse, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from deps import need
ap = argparse.ArgumentParser(); ap.add_argument('frames'); ap.add_argument('out'); ap.add_argument('--audio'); ap.add_argument('--fps', default='24')
a = ap.parse_args()
cmd = [need('ffmpeg'), '-loglevel', 'error', '-y', '-framerate', a.fps, '-i', f'{a.frames}/%04d.png']
if a.audio: cmd += ['-i', a.audio]
cmd += ['-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
if a.audio: cmd += ['-c:a', 'aac', '-b:a', '256k', '-shortest']
subprocess.run(cmd + [a.out], check=True); print('wrote', a.out)
