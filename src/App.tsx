import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import ConfigPage from "@/pages/ConfigPage";
import TradePage from "@/pages/TradePage";
import ReviewPage from "@/pages/ReviewPage";
import SettlementPage from "@/pages/SettlementPage";

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Navigate to="/config" replace />} />
        <Route path="/config" element={<ConfigPage />} />
        <Route path="/trade" element={<TradePage />} />
        <Route path="/review/:day" element={<ReviewPage />} />
        <Route path="/settlement" element={<SettlementPage />} />
      </Routes>
    </Router>
  );
}
