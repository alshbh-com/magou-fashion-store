import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Save } from 'lucide-react';
import { toast } from 'sonner';

export default function StoreSettings() {
  const [number, setNumber] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const client = useQueryClient();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['shop-settings'], queryFn: async () => {
    const { data, error } = await supabase.from('shop_settings').select('whatsapp_number').eq('id', 'store').single();
    if (error) throw error;
    return data;
  }});
  async function save() {
    const value = (number ?? data?.whatsapp_number ?? '').replace(/[\s+()-]/g, '');
    if (value && !/^[1-9]\d{9,14}$/.test(value)) return toast.error('أدخل الرقم الدولي، مثال: 201012345678');
    setSaving(true);
    try {
      const { error } = await supabase.from('shop_settings').update({ whatsapp_number: value }).eq('id', 'store').select('id').single();
      if (error) throw error;
      await client.invalidateQueries({ queryKey: ['shop-settings'] });
      toast.success('تم حفظ رقم واتساب');
    } catch { toast.error('الحفظ يتطلب تسجيل دخول بحساب مدير معتمد'); } finally { setSaving(false); }
  }
  return <section className="max-w-xl space-y-4">
    <h2 className="text-2xl font-bold">إعدادات المتجر</h2>
    {isError ? <Button variant="outline" onClick={() => refetch()}>إعادة المحاولة</Button> : <>
      <Label htmlFor="store-whatsapp">رقم واتساب بالصيغة الدولية</Label>
      <Input id="store-whatsapp" type="tel" dir="ltr" placeholder="201012345678" value={number ?? data?.whatsapp_number ?? ''} onChange={e => setNumber(e.target.value)} disabled={isPending} />
      <Button onClick={save} disabled={isPending || saving}><Save className="ml-2 h-4 w-4" />{saving ? 'جاري الحفظ...' : 'حفظ'}</Button>
    </>}
  </section>;
}
