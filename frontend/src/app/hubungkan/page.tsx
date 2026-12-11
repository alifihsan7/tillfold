import type { Metadata } from "next";
import { ConnectScreen } from "./ConnectScreen";

export const metadata: Metadata = { title: "Hubungkan AI | Tillfold", robots: { index: false } };

export default function ConnectPage() {
  return <ConnectScreen />;
}
