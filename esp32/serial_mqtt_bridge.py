"""Ponte Serial <-> MQTT para o ESP32 da esteira (sem necessidade de Wi-Fi)."""

import json
import socket
import sys
import threading
import time
import unicodedata

import paho.mqtt.client as mqtt
import serial

SERIAL_PORT = "COM15"
BAUD_RATE = 115200
# Usa o IP da placa de rede (não localhost) para evitar conflito com outro serviço na porta 1883 local
MQTT_HOST = socket.gethostbyname(socket.gethostname()) or "10.129.226.102"
MQTT_PORT = 1883

TOPIC_COMANDO = "linha/esteira/comando"
TOPIC_INSPECAO = "linha/inspecao"

NAO_CONFORME_VALS = {
    "nao_conforme",
    "naoconforme",
    "reprovado",
    "defeito",
    "nok",
    "0",
    "false",
}


def normalize_text(text: str) -> str:
    nfd = unicodedata.normalize("NFD", text.strip().lower())
    without_accents = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    return "_".join(without_accents.split())


def extract_inspection_status(raw_payload: str) -> str:
    raw = raw_payload.strip()
    if raw.startswith("{"):
        try:
            data = json.loads(raw)
            if isinstance(data, dict):
                for key in ("status", "resultado", "classe", "estado"):
                    if key in data:
                        return str(data[key])
        except json.JSONDecodeError:
            pass
    return raw


class SerialMqttBridge:
    def __init__(self, port: str, baud: int) -> None:
        self.ser = serial.Serial()
        self.ser.port = port
        self.ser.baudrate = baud
        self.ser.timeout = 0.2
        self.ser.dtr = False
        self.ser.rts = False
        self.ser.open()
        self._lock = threading.Lock()
        self._stop = False

    def send_to_esp32(self, cmd: str) -> None:
        with self._lock:
            self.ser.write((cmd + "\n").encode("utf-8"))
            self.ser.flush()
        print(f"[BRIDGE -> ESP32] {cmd}", flush=True)

    def read_serial_loop(self) -> None:
        while not self._stop:
            try:
                line = self.ser.readline().decode("utf-8", errors="replace").strip()
                if line:
                    print(f"[ESP32] {line}", flush=True)
            except serial.SerialException as exc:
                print(f"[SERIAL ERRO] {exc}", flush=True)
                break

    def close(self) -> None:
        self._stop = True
        if self.ser.is_open:
            self.ser.close()


def main() -> int:
    port = sys.argv[1] if len(sys.argv) > 1 else SERIAL_PORT
    print(f"[BRIDGE] Abrindo {port} a {BAUD_RATE} baud...", flush=True)
    bridge = SerialMqttBridge(port, BAUD_RATE)

    reader = threading.Thread(target=bridge.read_serial_loop, daemon=True)
    reader.start()

    time.sleep(1.5)
    bridge.send_to_esp32("PING")

    def on_connect(client, userdata, flags, reason_code, properties=None):
        print(f"[MQTT] Conectado em {MQTT_HOST}:{MQTT_PORT} (rc={reason_code})", flush=True)
        client.subscribe([(TOPIC_COMANDO, 1), (TOPIC_INSPECAO, 1)])

    def on_message(client, userdata, msg):
        payload = msg.payload.decode("utf-8", errors="replace").strip()
        print(f"[MQTT RX] {msg.topic} -> {payload}", flush=True)

        if msg.topic == TOPIC_COMANDO:
            cmd = payload.upper()
            if cmd in ("LIGAR", "PARAR"):
                bridge.send_to_esp32(cmd)
        elif msg.topic == TOPIC_INSPECAO:
            status = normalize_text(extract_inspection_status(payload))
            if status in NAO_CONFORME_VALS:
                bridge.send_to_esp32("PARAR")

    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="bridge-serial-esp32")
    client.on_connect = on_connect
    client.on_message = on_message
    client.connect(MQTT_HOST, MQTT_PORT, keepalive=60)

    try:
        client.loop_forever()
    except KeyboardInterrupt:
        print("\n[BRIDGE] Encerrando...", flush=True)
    finally:
        bridge.close()
        client.disconnect()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
