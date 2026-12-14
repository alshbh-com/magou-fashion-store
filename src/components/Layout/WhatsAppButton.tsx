import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { MessageCircle } from "lucide-react";

const WhatsAppButton = () => {
  const { data } = useQuery({ queryKey: ["shop-settings"], queryFn: async () => { const { data, error } = await supabase.from("shop_settings").select("whatsapp_number").eq("id", "store").single(); if (error) throw error; return data; } });
  const phoneNumber = data?.whatsapp_number;
  const message = " مرحباً، أود الاستفسار ";

  const handleWhatsAppClick = () => {
    if (!phoneNumber) return;
    const url = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
  };

  if (!phoneNumber) return null;
  return (
    <button
      onClick={handleWhatsAppClick}
      className="fixed bottom-6 left-6 z-50 bg-[#25D366] text-white p-4 rounded-full shadow-lg hover:scale-110 transition-transform duration-300 hover:shadow-[0_0_30px_rgba(37,211,102,0.5)] animate-bounce"
      aria-label="تواصل معنا على واتساب"
    >
      <MessageCircle className="h-6 w-6" />
    </button>
  );
};

export default WhatsAppButton;
