"""The actions an AI app may take. Each one runs an existing API route, so its rules and checks apply unchanged."""
import json
import uuid
from dataclasses import dataclass
from datetime import timedelta
from functools import cached_property

import httpx

from app.core.config import settings
from app.core.security import create_access_token


@dataclass
class Tool:
    name: str
    title: str
    method: str
    path: str
    about: str
    destructive: bool = False
    defaults: tuple = ()
    # Built from the arguments, so a repeated call is recorded once.
    request_key: bool = False
    drop: tuple = ()

    @property
    def writes(self) -> bool:
        return self.method != "GET"


TOOLS = [
    Tool("ringkasan_keuangan", "Ringkasan keuangan", "GET", "/analytics/summary",
         "Pemasukan, pengeluaran, selisih, saldo, pengeluaran per kategori, dan batas belanja harian (safe_to_spend) untuk satu periode. "
         "Tanpa argumen: siklus gajian berjalan. Rentang lain: period_type=custom dengan start dan end.", drop=("daily_trend", "burn_chart")),
    Tool("perkiraan_kas", "Perkiraan kas", "GET", "/analytics/outlook",
         "Rekening yang berisiko kurang sebelum gajian berikutnya, tagihan yang akan datang, dan sisa yang aman ditabung. end_expected sudah dikurangi saldo minimal (minimum)."),
    Tool("cari_transaksi", "Cari transaksi", "GET", "/transactions/history",
         "Cari dan jumlahkan transaksi. type: income, expense, transfer, adjustment. Total dihitung dari semua hasil, bukan hanya halaman ini. "
         "Halaman berikutnya pakai skip."),
    Tool("daftar_rekening", "Daftar rekening", "GET", "/accounts",
         "Semua rekening dan dompet dengan id, nama, saldo (current_balance), dan saldo minimal yang tidak bisa dipakai (minimum_balance). Transaksi memakai nama rekening persis seperti di sini.", drop=("pockets",)),
    Tool("daftar_kategori", "Daftar kategori", "GET", "/categories", "Semua kategori pemasukan dan pengeluaran."),
    Tool("daftar_kantong", "Daftar kantong", "GET", "/pockets",
         "Kantong (pembagian saldo di dalam rekening) beserta isi, target, dan pemakaiannya.",
         drop=("items", "total_jago_balance", "recent_mutations")),
    Tool("daftar_target", "Daftar target tabungan", "GET", "/goals", "Target tabungan dengan progres dan perkiraan selesai."),
    Tool("daftar_tagihan", "Daftar tagihan", "GET", "/subscriptions", "Tagihan rutin dengan jatuh tempo dan status bayar."),
    Tool("cek_tagihan", "Cek pembayaran tagihan", "GET", "/subscriptions/{sub_id}/payment",
         "Periode, nominal, dan status bayar satu tagihan. Panggil sebelum bayar_tagihan; candidates adalah transaksi yang mungkin sudah membayarnya."),
    Tool("cek_saldo", "Cek saldo catatan", "GET", "/accounts/{account_id}/reconciliation",
         "Saldo satu rekening menurut catatan dan id transaksi terakhirnya. Panggil sebelum cocokkan_saldo."),
    Tool("daftar_pinjaman", "Daftar pinjaman antar rekening", "GET", "/internal-loans",
         "Pinjaman antar rekening milik sendiri. status: active, settled, cancelled, all."),

    Tool("catat_transaksi", "Catat transaksi", "POST", "/transactions",
         "Catat satu pemasukan (income) atau pengeluaran (expense). Nominal rupiah bulat. Tanpa date berarti hari ini (WIB). "
         "Kalau ditolak karena mungkin dobel, tanya pengguna dulu; kirim ulang dengan check_duplicate=false hanya kalau mereka bilang memang transaksi berbeda.",
         defaults=(("check_duplicate", True),)),
    Tool("ubah_transaksi", "Ubah transaksi", "PUT", "/transactions/{tx_id}",
         "Ubah transaksi yang ada. Kirim hanya yang berubah.", destructive=True),
    Tool("hapus_transaksi", "Hapus transaksi", "DELETE", "/transactions/{tx_id}",
         "Hapus transaksi permanen; transfer terhapus berpasangan.", destructive=True),
    Tool("catat_transfer", "Catat transfer", "POST", "/transactions/transfer",
         "Catat pemindahan uang antar rekening sendiri. add_to_spending_budget=true kalau uangnya menambah anggaran belanja harian."),
    Tool("catat_gaji", "Catat gaji", "POST", "/paycheck/record",
         "Catat gaji masuk. start_cycle=true memulai siklus anggaran baru. allocations opsional: rencana pembagian ke account_id lain.",
         request_key=True),
    Tool("bayar_tagihan", "Catat pembayaran tagihan", "POST", "/subscriptions/{sub_id}/payment",
         "Catat tagihan sudah dibayar. Isi period, expected_amount, expected_account dari cek_tagihan (payment_period, amount, account)."),
    Tool("tambah_tagihan", "Tambah tagihan", "POST", "/subscriptions",
         "Tambah tagihan rutin. billing_cycle: monthly, yearly. account berisi nama rekening."),
    Tool("ubah_tagihan", "Ubah tagihan", "PUT", "/subscriptions/{sub_id}", "Ubah tagihan. Kirim hanya yang berubah.", destructive=True),
    Tool("hapus_tagihan", "Hapus tagihan", "DELETE", "/subscriptions/{sub_id}", "Hapus tagihan rutin.", destructive=True),
    Tool("tambah_target", "Tambah target tabungan", "POST", "/goals",
         "Tambah target tabungan. linked_account (nama rekening) atau pocket_id membuat progres mengikuti saldonya."),
    Tool("ubah_target", "Ubah target tabungan", "PUT", "/goals/{goal_id}", "Ubah target tabungan. Kirim hanya yang berubah.", destructive=True),
    Tool("hapus_target", "Hapus target tabungan", "DELETE", "/goals/{goal_id}", "Hapus target tabungan; saldo rekening tidak berubah.", destructive=True),
    Tool("pindah_saldo_kantong", "Pindah saldo kantong", "POST", "/pockets/transfer",
         "Pindahkan saldo antar kantong dalam rekening yang sama."),
    Tool("tambah_kantong", "Tambah kantong", "POST", "/pockets",
         "Tambah kantong di satu rekening. role: operasional, tagihan, darurat, tabungan, investasi."),
    Tool("ubah_kantong", "Ubah kantong", "PUT", "/pockets/{pocket_id_or_slug}", "Ubah nama, target, atau jenis kantong.", destructive=True),
    Tool("hapus_kantong", "Hapus kantong", "DELETE", "/pockets/{pocket_id_or_slug}", "Hapus satu kantong.", destructive=True),
    Tool("tambah_rekening", "Tambah rekening", "POST", "/accounts",
         "Tambah rekening atau dompet. type: operasional, tagihan, gajian, tabungan, investasi, darurat, ewallet."),
    Tool("ubah_rekening", "Ubah rekening", "PUT", "/accounts/{account_id}", "Ubah nama, jenis, label, atau saldo minimal (minimum_balance) rekening.", destructive=True),
    Tool("arsipkan_rekening", "Arsipkan rekening", "PUT", "/accounts/{account_id}/archive",
         "Arsipkan rekening (is_archived=true) atau aktifkan lagi (false)."),
    Tool("cocokkan_saldo", "Cocokkan saldo", "POST", "/accounts/{account_id}/reconciliation",
         "Samakan saldo catatan dengan saldo asli (actual_balance) lewat transaksi penyesuaian. expected_balance dan latest_transaction_id dari cek_saldo.",
         request_key=True),
    Tool("tambah_kategori", "Tambah kategori", "POST", "/categories", "Tambah kategori. type: expense atau income."),
    Tool("ubah_kategori", "Ubah kategori", "PUT", "/categories/{category_id}", "Ubah kategori; transaksi lamanya ikut berganti nama.", destructive=True),
    Tool("tambah_pinjaman", "Catat pinjaman antar rekening", "POST", "/internal-loans",
         "Catat pinjaman dari satu rekening sendiri ke rekening sendiri lainnya."),
    Tool("lunasi_pinjaman", "Lunasi pinjaman", "POST", "/internal-loans/{loan_id}/settle",
         "Catat pelunasan pinjaman antar rekening. Tanpa amount berarti lunas penuh."),
]


def inline(node, schemas):
    if isinstance(node, list):
        return [inline(item, schemas) for item in node]
    if not isinstance(node, dict):
        return node
    if "$ref" in node:
        return inline(schemas[node["$ref"].rsplit("/", 1)[-1]], schemas)
    # A property may itself be called "title", so only drop the string-valued annotation.
    return {key: inline(value, schemas) for key, value in node.items() if not (key == "title" and isinstance(value, str))}


class Toolbox:
    def __init__(self, app):
        self.app = app

    @cached_property
    def _specs(self):
        """name -> (tool, JSON schema, where each argument goes)"""
        openapi = self.app.openapi()
        schemas = openapi.get("components", {}).get("schemas", {})
        specs = {}
        for tool in TOOLS:
            route = openapi["paths"][settings.API_V1_STR + tool.path][tool.method.lower()]
            properties, required, places = {}, [], {}
            for param in route.get("parameters", []):
                schema = {**inline(param["schema"], schemas), **({"description": param["description"]} if "description" in param else {})}
                if param["in"] == "path":
                    schema = {"type": "integer", "minimum": 1}
                properties[param["name"]], places[param["name"]] = schema, param["in"]
                if param.get("required"):
                    required.append(param["name"])
            if "requestBody" in route:
                body = inline(route["requestBody"]["content"]["application/json"]["schema"], schemas)
                # An optional body is wrapped as anyOf [object, null].
                body = next((option for option in body.get("anyOf", [body]) if option.get("type") == "object"), body)
                for name, schema in body["properties"].items():
                    if name in places:
                        raise ValueError(f"{tool.name}: argumen {name} bentrok")
                    properties[name], places[name] = schema, "body"
                required += body.get("required", [])
            if tool.request_key:
                properties.pop("request_key")
                required.remove("request_key")
            for name, value in tool.defaults:
                properties[name] = {**properties[name], "default": value}
            schema = {"type": "object", "properties": properties, "additionalProperties": False}
            if required:
                schema["required"] = required
            specs[tool.name] = (tool, schema, places)
        return specs

    def listing(self, can_write: bool):
        return [{
            "name": tool.name, "title": tool.title, "description": tool.about, "inputSchema": schema,
            "annotations": {"title": tool.title, "readOnlyHint": not tool.writes,
                            "destructiveHint": tool.destructive, "openWorldHint": False},
        } for tool, schema, _ in self._specs.values() if can_write or not tool.writes]

    async def call(self, name: str, arguments: dict, user_id: int, session_version: int, can_write: bool):
        """Returns (text, is_error); raises KeyError for an unknown tool."""
        tool, schema, places = self._specs[name]
        if tool.writes and not can_write:
            return "Koneksi ini hanya boleh membaca. Pengguna bisa menghubungkan ulang dengan izin mengubah.", True
        unknown = set(arguments) - set(schema["properties"])
        missing = set(schema.get("required", [])) - set(arguments)
        if unknown or missing:
            parts = [f"Argumen tidak dikenal: {', '.join(sorted(unknown))}."] if unknown else []
            parts += [f"Argumen wajib belum diisi: {', '.join(sorted(missing))}."] if missing else []
            return " ".join(parts), True

        values = {**dict(tool.defaults), **arguments}
        if tool.request_key:
            seed = json.dumps([user_id, name, values], sort_keys=True)
            values["request_key"] = str(uuid.uuid5(uuid.NAMESPACE_URL, seed))
            places = {**places, "request_key": "body"}
        path, query, body = tool.path, {}, {}
        for key, value in values.items():
            if places[key] == "path":
                if isinstance(value, bool) or not isinstance(value, int) or value < 1:
                    return f"{key} harus berupa id angka.", True
                path = path.replace("{" + key + "}", str(value))
            elif places[key] == "query":
                if isinstance(value, (dict, list)):
                    return f"{key} tidak valid.", True
                if value is not None:
                    query[key] = str(value).lower() if isinstance(value, bool) else value
            else:
                body[key] = value

        session = create_access_token(user_id, timedelta(seconds=60), session_version=session_version, auth_method="mcp")
        transport = httpx.ASGITransport(app=self.app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://tillfold.internal") as client:
            response = await client.request(
                tool.method, settings.API_V1_STR + path, params=query,
                json=body if tool.method in ("POST", "PUT") else None,
                headers={"Authorization": f"Bearer {session}"},
            )
        try:
            data = response.json()
        except ValueError:
            data = None
        if response.status_code >= 500 or data is None:
            return "Tillfold gagal memproses permintaan ini.", True
        if response.is_error:
            detail = data.get("detail", data) if isinstance(data, dict) else data
            return detail if isinstance(detail, str) else json.dumps(detail, ensure_ascii=False), True
        return json.dumps(prune(data, tool.drop), ensure_ascii=False, separators=(",", ":")), False


def prune(data, drop):
    if isinstance(data, list):
        return [prune(item, drop) for item in data]
    if isinstance(data, dict):
        return {key: prune(value, drop) for key, value in data.items() if key not in drop}
    return data
