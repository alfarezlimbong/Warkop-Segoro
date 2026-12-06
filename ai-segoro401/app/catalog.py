"""Katalog menu (master menu DS): sumber kebenaran nama, kategori, satuan, harga, dan `safety_stock`."""

from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class MenuItem:
    menu_id: str
    menu_name: str
    category: str
    unit: str
    unit_price: int
    safety_stock: int
    initial_stock: int


class Catalog:
    def __init__(self, items: list[MenuItem]):
        if not items:
            raise ValueError("Katalog menu kosong")
        self._items = {i.menu_id: i for i in sorted(items, key=lambda x: x.menu_id)}

    @classmethod
    def from_csv(cls, path: Path) -> "Catalog":
        with open(path, encoding="utf-8", newline="") as f:
            rows = list(csv.DictReader(f))
        items = [
            MenuItem(
                menu_id=r["menu_id"].strip(),
                menu_name=r["menu_name"].strip(),
                category=r["category"].strip(),
                unit=r["unit"].strip(),
                unit_price=int(r["unit_price"]),
                safety_stock=int(r["safety_stock"]),
                initial_stock=int(r["initial_stock"]),
            )
            for r in rows
        ]
        return cls(items)

    def get(self, menu_id: str) -> MenuItem | None:
        return self._items.get(menu_id)

    @property
    def menu_ids(self) -> list[str]:
        return list(self._items)

    @property
    def items(self) -> list[MenuItem]:
        return list(self._items.values())

    def __len__(self) -> int:
        return len(self._items)
