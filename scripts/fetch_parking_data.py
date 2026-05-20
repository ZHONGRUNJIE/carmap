"""
从广州市停车信息管理系统公开 API 全量抓取停车场数据
API 来源：www.tcc.jtj.gz.gov.cn — 广州市交通运输局官方系统
数据总量：约 10,630 条
"""
import requests
import json
import time
import os
from datetime import datetime

API_URL = "https://www.tcc.jtj.gz.gov.cn/api/services/app/ParkingRegister/ParkingRegisterPublic/GetFormType2"
OUTPUT_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")

# 广州中心坐标
CENTER_LAT = 23.129112
CENTER_LNG = 113.264385
RADIUS = 1000000  # 1000km，覆盖全广州
PAGE_SIZE = 100  # 每页条数，调大以加快抓取


HEADERS = {
    "Referer": "https://www.tcc.jtj.gz.gov.cn/dist/parksmap/index.html",
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
}


def fetch_page(skip: int, take: int = PAGE_SIZE) -> dict:
    # API uses TWO separate center params, not a comma-joined value
    url = (
        f"{API_URL}?center={CENTER_LNG}&center={CENTER_LAT}"
        f"&radius={RADIUS}&keyword=&skip={skip}&take={take}"
        f"&dependent=1&order={{20:false}}"
    )
    resp = requests.get(url, headers=HEADERS, timeout=30)
    resp.raise_for_status()
    return resp.json()


def parse_lot(item: dict) -> dict:
    """将原始 API 数据转为结构化记录"""
    ext1 = item.get("ext1") or {}
    portals = item.get("portal") or []
    coords = portals[0]["coordinates"] if portals else [None, None]

    return {
        "id": item.get("id"),
        "name": item.get("parking_name"),
        "address": item.get("parking_addr"),
        "area": item.get("area_name"),
        "street": item.get("street_Name"),
        "lng": coords[0],
        "lat": coords[1],
        "total_spaces": item.get("space_number"),
        "ground_spaces": item.get("ground_space"),
        "outdoor_spaces": item.get("outdoor_space"),
        "indoor_spaces": item.get("indoor_space"),
        "underground_spaces": item.get("underground_space"),
        "mechanical_spaces": item.get("mechanical_space"),
        "handicapped_spaces": item.get("handicapped_space"),
        "charge_type": ext1.get("charge_type"),
        "day_fee": ext1.get("day_fee"),
        "night_fee": ext1.get("night_fee"),
        "oneday_limit_fee": ext1.get("oneday_limit_fee"),
        "other_fee": ext1.get("other_fee"),
        "billing_method": ext1.get("billing_method"),
        "payment_methods": ext1.get("payment_method"),
        "ev_fast_chargers": ext1.get("fast_recharged_space"),
        "ev_slow_chargers": ext1.get("slow_recharged_space"),
        "has_public_toilets": bool(ext1.get("public_toilets")),
        "service_type": item.get("service_object_type"),
        "building_type": item.get("building_properties_type"),
        "service_functions": item.get("service_function_type"),
        "company_name": item.get("company_name"),
    }


def main():
    # 先获取总数
    print("正在获取数据总量...")
    first_page = fetch_page(0, take=1)
    total = first_page["result"]["totalCount"]
    print(f"数据总量: {total} 条")

    all_lots = []
    failed_pages = []

    for skip in range(0, total, PAGE_SIZE):
        page_num = skip // PAGE_SIZE + 1
        total_pages = (total + PAGE_SIZE - 1) // PAGE_SIZE
        print(f"抓取第 {page_num}/{total_pages} 页 (offset={skip})...", end=" ")

        try:
            data = fetch_page(skip)
            items = data["result"]["items"]
            parsed = [parse_lot(item) for item in items]
            all_lots.extend(parsed)
            print(f"获取 {len(parsed)} 条 ✓")
        except Exception as e:
            print(f"失败 ✗ ({e})")
            failed_pages.append(skip)

        # 礼貌间隔，避免给服务器造成压力
        if skip + PAGE_SIZE < total:
            time.sleep(0.3)

    # 重试失败页
    for skip in failed_pages:
        print(f"重试 offset={skip}...", end=" ")
        try:
            time.sleep(1)
            data = fetch_page(skip)
            items = data["result"]["items"]
            parsed = [parse_lot(item) for item in items]
            all_lots.extend(parsed)
            print(f"获取 {len(parsed)} 条 ✓")
        except Exception as e:
            print(f"仍然失败 ✗ ({e})")

    # 保存
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")

    # 全量 JSON
    full_path = os.path.join(OUTPUT_DIR, f"parking_lots_full_{timestamp}.json")
    with open(full_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "source": "广州市交通运输局 — 停车信息管理系统",
                "source_url": API_URL,
                "fetch_time": datetime.now().isoformat(),
                "total": len(all_lots),
                "data": all_lots,
            },
            f,
            ensure_ascii=False,
            indent=2,
        )

    # 各区统计
    area_counts = {}
    for lot in all_lots:
        area = lot["area"] or "未知"
        area_counts[area] = area_counts.get(area, 0) + 1

    print(f"\n===== 抓取完成 =====")
    print(f"总计: {len(all_lots)} 条")
    print(f"失败页: {len(failed_pages)}")
    print(f"\n各区分布:")
    for area, count in sorted(area_counts.items(), key=lambda x: -x[1]):
        print(f"  {area}: {count}")
    print(f"\n全量数据: {full_path}")

    # 性价比分析预览
    print(f"\n===== 性价比停车场 TOP 20（24h封顶最低） =====")
    with_fee = [l for l in all_lots if l["oneday_limit_fee"] and l["oneday_limit_fee"] > 0]
    with_fee.sort(key=lambda x: x["oneday_limit_fee"])
    for i, lot in enumerate(with_fee[:20]):
        print(
            f"  {i+1}. [{lot['area']}] {lot['name']} — "
            f"{lot['day_fee']} | 夜间: {lot['night_fee']} | "
            f"24h封顶: {lot['oneday_limit_fee']}元"
        )


if __name__ == "__main__":
    main()
