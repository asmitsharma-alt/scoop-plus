import subprocess
import time
import re
import sys

sys.stdout.reconfigure(encoding='utf-8')

DEVICE = "ad4055920506"

def adb(cmd):
    full_cmd = f"adb -s {DEVICE} {cmd}"
    res = subprocess.run(full_cmd, shell=True, capture_output=True, text=True, encoding='utf-8', errors='ignore')
    return res.stdout.strip()

def play_and_measure(episode_id, is_cold=True):
    if is_cold:
        adb("shell am force-stop com.scoopplus.app")
        time.sleep(0.5)
        adb("logcat -c")
        adb("shell am start -W -n com.scoopplus.app/.MainActivity")
        time.sleep(1.0)
    else:
        # Press back to exit player to home
        adb("shell input keyevent KEYCODE_BACK")
        time.sleep(0.8)
        adb("logcat -c")

    # Tap Play / Watch Now
    adb("shell input tap 215 613")
    
    start_wait = time.time()
    ttff = None
    while time.time() - start_wait < 25:
        logs = adb("logcat -d -s ScoopPlayer:I")
        m = re.search(r"TTFF Time-To-First-Frame:\s*(\d+)ms", logs)
        if m:
            ttff = int(m.group(1))
            break
        time.sleep(0.3)
    return ttff

print("\n==============================================")
print("=== TTFF 5 COLD & 5 WARM BENCHMARK RUN ===")
print("==============================================")

cold_results = []
print("\n--- Running 5 Cold Plays (shinchan_movie_adult_empire) ---")
for i in range(1, 6):
    ms = play_and_measure("shinchan_movie_adult_empire", is_cold=True)
    print(f"  [Cold Play #{i}] TTFF = {ms} ms")
    if ms:
        cold_results.append(ms)

warm_results = []
print("\n--- Running 5 Warm Plays (Same URL, SimpleCache active) ---")
for i in range(1, 6):
    ms = play_and_measure("shinchan_movie_adult_empire", is_cold=False)
    print(f"  [Warm Play #{i}] TTFF = {ms} ms")
    if ms:
        warm_results.append(ms)

if cold_results:
    sc = sorted(cold_results)
    print(f"\n=> COLD TTFF STATS: Min = {sc[0]} ms | Median = {sc[len(sc)//2]} ms | Max = {sc[-1]} ms")

if warm_results:
    sw = sorted(warm_results)
    print(f"=> WARM TTFF STATS: Min = {sw[0]} ms | Median = {sw[len(sw)//2]} ms | Max = {sw[-1]} ms")
