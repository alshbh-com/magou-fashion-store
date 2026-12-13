import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { effectivePrice } from '@/lib/storeRules';

export default function DailyOffers() {
  const [ref, api] = useEmblaCarousel({ loop: true, direction: 'rtl', align: 'start' });
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const { data = [], isPending, isError, refetch } = useQuery({
    queryKey: ['daily-offers'],
    queryFn: async () => {
      const { data, error } = await supabase.from('products').select('id,name,image_url,price,offer_price,is_offer,offer_expires_at').eq('show_in_daily_offers', true).order('updated_at', { ascending: false }).abortSignal(AbortSignal.timeout(12000));
      if (error) throw error;
      return data || [];
    }, retry: 1,
  });
  useEffect(() => {
    if (!api || paused || interacting || data.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => { if (!document.hidden) api.scrollNext(); }, 3500);
    return () => window.clearInterval(timer);
  }, [api, paused, interacting, data.length]);
  return <section className="py-8 bg-muted/40" aria-label="عروض اليوم" onMouseEnter={() => setInteracting(true)} onMouseLeave={() => setInteracting(false)} onFocusCapture={() => setInteracting(true)} onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) setInteracting(false); }}>
    <div className="container mx-auto px-4">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h2 className="text-2xl font-bold text-primary">عروض اليوم</h2>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" aria-label="العرض السابق" title="العرض السابق" disabled={data.length < 2} onClick={() => api?.scrollPrev()}><ArrowRight className="h-4 w-4" /></Button>
          <Button variant="outline" size="icon" aria-label={paused ? 'تشغيل الحركة' : 'إيقاف الحركة'} title={paused ? 'تشغيل الحركة' : 'إيقاف الحركة'} onClick={() => setPaused(p => !p)}>{paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</Button>
          <Button variant="outline" size="icon" aria-label="العرض التالي" title="العرض التالي" disabled={data.length < 2} onClick={() => api?.scrollNext()}><ArrowLeft className="h-4 w-4" /></Button>
        </div>
      </div>
      {isPending ? <p className="py-8 text-muted-foreground">جاري تحميل عروض اليوم...</p> : isError ? <div role="alert"><p>تعذر تحميل العروض</p><Button variant="outline" onClick={() => refetch()}>إعادة المحاولة</Button></div> : data.length === 0 ? <p className="py-6 text-muted-foreground">لا توجد عروض اليوم حالياً</p> : <div ref={ref} className="overflow-hidden" dir="rtl"><div className="flex gap-4">
        {data.map(product => <article key={product.id} className="min-w-0 flex-none basis-[82%] sm:basis-[42%] lg:basis-[24%] overflow-hidden rounded-lg border bg-card">
          <Link to={`/products/${product.id}`}><img src={product.image_url || '/placeholder.svg'} alt={product.name || 'منتج'} loading="lazy" decoding="async" className="aspect-square w-full object-contain bg-background" /><div className="p-4 space-y-3"><h3 className="font-semibold line-clamp-2 min-h-12">{product.name}</h3><p className="font-bold text-primary">{effectivePrice(product)} جنيه</p><Button className="w-full">عرض التفاصيل</Button></div></Link>
        </article>)}
      </div></div>}
    </div>
  </section>;
}
