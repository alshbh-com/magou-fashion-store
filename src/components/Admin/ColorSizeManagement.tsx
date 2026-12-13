import { validSize, normalizeSize } from "@/lib/storeRules";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Plus, Trash2, Pencil, Check, X } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Product {
  id: string;
  name_ar: string;
  name: string;
  price: number;
  stock_quantity: number;
}

interface ProductColor {
  id: string;
  product_id: string;
  color_name: string;
  color_name_ar: string;
  color_code: string | null;
}

interface ProductSize {
  id: string;
  product_id: string;
  size_name: string;
  price: number;
  stock_quantity: number | null;
}

const ColorSizeManagement = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [colors, setColors] = useState<ProductColor[]>([]);
  const [sizes, setSizes] = useState<ProductSize[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const [colorForm, setColorForm] = useState({
    color_name: "",
    color_name_ar: "",
    color_code: "#000000",
  });

  const [sizeForm, setSizeForm] = useState({
    size_name: "",
    price: 0,
    stock_quantity: 0,
  });

  const [editingColorId, setEditingColorId] = useState<string | null>(null);
  const [editColorForm, setEditColorForm] = useState({ color_name_ar: "", color_code: "#000000" });
  const [editingSizeId, setEditingSizeId] = useState<string | null>(null);
  const [editSizeForm, setEditSizeForm] = useState({ size_name: "", price: 0, stock_quantity: 0 });

  const startEditColor = (c: ProductColor) => {
    setEditingColorId(c.id);
    setEditColorForm({ color_name_ar: c.color_name_ar, color_code: c.color_code || "#000000" });
  };

  const saveEditColor = async () => {
    if (!editingColorId) return;
    try {
      const { error } = await supabase
        .from("product_colors")
        .update({
          color_name: editColorForm.color_name_ar,
          color_name_ar: editColorForm.color_name_ar,
          color_code: editColorForm.color_code,
        })
        .eq("id", editingColorId).select("id").single();
      if (error) throw error;
      toast.success("تم تحديث اللون");
      setEditingColorId(null);
      fetchProductColors();
    } catch (e) {
      console.error(e);
      toast.error("فشل تحديث اللون");
    }
  };

  const startEditSize = (s: ProductSize) => {
    setEditingSizeId(s.id);
    setEditSizeForm({ size_name: s.size_name, price: s.price, stock_quantity: s.stock_quantity || 0 });
  };

  const saveEditSize = async () => {
    if (!editingSizeId || !validSize(editSizeForm.size_name, editSizeForm.price, editSizeForm.stock_quantity)) return toast.error("أدخل مقاساً وسعراً أكبر من صفر ومخزوناً صحيحاً");
    if (sizes.some(s => s.id !== editingSizeId && normalizeSize(s.size_name) === normalizeSize(editSizeForm.size_name))) return toast.error("المقاس موجود بالفعل، عدّل المقاس الحالي");
    try {
      const { error } = await supabase
        .from("product_sizes")
        .update({
          size_name: editSizeForm.size_name,
          price: editSizeForm.price,
          stock_quantity: editSizeForm.stock_quantity,
        })
        .eq("id", editingSizeId).select("id").single();
      if (error) throw error;
      toast.success("تم تحديث المقاس");
      setEditingSizeId(null);
      fetchProductSizes();
    } catch (e) {
      console.error(e);
      toast.error("فشل تحديث المقاس");
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    if (selectedProductId) {
      fetchProductColors();
      fetchProductSizes();
    }
  }, [selectedProductId]);

  const fetchProducts = async () => {
    try {
      const { data, error } = await supabase
        .from("products")
        .select("id, name_ar, name, price, stock_quantity")
        .order("name_ar");

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error("Error fetching products:", error);
      toast.error("فشل في تحميل المنتجات");
    } finally {
      setLoading(false);
    }
  };

  const fetchProductColors = async () => {
    if (!selectedProductId) return;

    try {
      const { data, error } = await supabase
        .from("product_colors")
        .select("*")
        .eq("product_id", selectedProductId);

      if (error) throw error;
      setColors(data || []);
    } catch (error) {
      console.error("Error fetching colors:", error);
      toast.error("فشل في تحميل الألوان");
    }
  };

  const fetchProductSizes = async () => {
    if (!selectedProductId) return;

    try {
      const { data, error } = await supabase
        .from("product_sizes")
        .select("*")
        .eq("product_id", selectedProductId);

      if (error) throw error;
      setSizes(data || []);
    } catch (error) {
      console.error("Error fetching sizes:", error);
      toast.error("فشل في تحميل المقاسات");
    }
  };

  const addColor = async () => {
    if (!selectedProductId || !colorForm.color_name_ar) {
      toast.error("الرجاء اختيار منتج وإدخال اسم اللون");
      return;
    }

    try {
      const { error } = await supabase.from("product_colors").insert([
        {
          id: crypto.randomUUID(),
          product_id: selectedProductId,
          color_name: colorForm.color_name_ar, // Use Arabic for English too
          color_name_ar: colorForm.color_name_ar,
          color_code: colorForm.color_code,
        },
      ]);

      if (error) throw error;

      toast.success("تم إضافة اللون");
      setColorForm({ color_name: "", color_name_ar: "", color_code: "#000000" });
      fetchProductColors();
    } catch (error) {
      console.error("Error adding color:", error);
      toast.error("فشل في إضافة اللون");
    }
  };

  const deleteColor = async (id: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا اللون؟")) return;

    try {
      const { error } = await supabase
        .from("product_colors")
        .delete()
        .eq("id", id).select("id").single();

      if (error) throw error;

      toast.success("تم حذف اللون");
      fetchProductColors();
    } catch (error) {
      console.error("Error deleting color:", error);
      toast.error("فشل في حذف اللون");
    }
  };

  const addSize = async () => {
    if (!selectedProductId || !validSize(sizeForm.size_name, sizeForm.price, sizeForm.stock_quantity)) {
      toast.error("الرجاء اختيار منتج وإدخال مقاس وسعر أكبر من صفر ومخزون صحيح");
      return;
    }

    if (sizes.some(s => normalizeSize(s.size_name) === normalizeSize(sizeForm.size_name))) return toast.error("المقاس موجود بالفعل، عدّل المقاس الحالي");
    try {
      const { error } = await supabase.from("product_sizes").insert([
        {
          id: crypto.randomUUID(),
          product_id: selectedProductId,
          size_name: sizeForm.size_name,
          price: sizeForm.price,
          stock_quantity: sizeForm.stock_quantity,
        },
      ]);

      if (error) throw error;

      toast.success("تم إضافة المقاس");
      setSizeForm({ size_name: "", price: products.find(p => p.id === selectedProductId)?.price || 0, stock_quantity: products.find(p => p.id === selectedProductId)?.stock_quantity || 0 });
      fetchProductSizes();
    } catch (error) {
      console.error("Error adding size:", error);
      toast.error("فشل في إضافة المقاس");
    }
  };

  const deleteSize = async (id: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا المقاس؟")) return;

    try {
      const { error } = await supabase
        .from("product_sizes")
        .delete()
        .eq("id", id).select("id").single();

      if (error) throw error;

      toast.success("تم حذف المقاس");
      fetchProductSizes();
    } catch (error) {
      console.error("Error deleting size:", error);
      toast.error("فشل في حذف المقاس");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">إدارة الألوان والمقاسات</h2>

      <Card className="p-6">
        <div className="mb-6">
          <Label>اختر المنتج</Label>
          <Select value={selectedProductId} onValueChange={id => { setSelectedProductId(id); setColors([]); setSizes([]); setEditingSizeId(null); setEditingColorId(null); const p = products.find(p => p.id === id); setSizeForm({ size_name: "", price: p?.price || 0, stock_quantity: p?.stock_quantity || 0 }); }}>
            <SelectTrigger>
              <SelectValue placeholder="اختر المنتج" />
            </SelectTrigger>
            <SelectContent>
              {products.map((product) => (
                <SelectItem key={product.id} value={product.id}>
                  {product.name_ar || product.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedProductId && (
          <Tabs defaultValue="colors" dir="rtl">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="colors">الألوان</TabsTrigger>
              <TabsTrigger value="sizes">المقاسات</TabsTrigger>
            </TabsList>

            <TabsContent value="colors" className="space-y-4">
              <Card className="p-4">
                <h3 className="font-bold mb-4">إضافة لون جديد</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <Label>اسم اللون</Label>
                    <Input
                      value={colorForm.color_name_ar}
                      onChange={(e) =>
                        setColorForm({ ...colorForm, color_name_ar: e.target.value })
                      }
                      placeholder="أحمر، أزرق، إلخ"
                    />
                  </div>
                  <div>
                    <Label>كود اللون</Label>
                    <Input
                      type="color"
                      value={colorForm.color_code}
                      onChange={(e) =>
                        setColorForm({ ...colorForm, color_code: e.target.value })
                      }
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={addColor} className="w-full">
                      <Plus className="ml-2 h-4 w-4" />
                      إضافة
                    </Button>
                  </div>
                </div>
              </Card>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">اللون</TableHead>
                    <TableHead className="text-right">الاسم</TableHead>
                    <TableHead className="text-right">الإجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {colors.map((color) => (
                    <TableRow key={color.id}>
                      {editingColorId === color.id ? (
                        <>
                          <TableCell>
                            <Input
                              type="color"
                              value={editColorForm.color_code}
                              onChange={(e) => setEditColorForm({ ...editColorForm, color_code: e.target.value })}
                              className="w-12 h-10 p-1"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              value={editColorForm.color_name_ar}
                              onChange={(e) => setEditColorForm({ ...editColorForm, color_name_ar: e.target.value })}
                            />
                          </TableCell>
                          <TableCell className="flex gap-2">
                            <Button size="sm" onClick={saveEditColor}><Check className="h-4 w-4" /></Button>
                            <Button size="sm" variant="outline" onClick={() => setEditingColorId(null)}><X className="h-4 w-4" /></Button>
                          </TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell>
                            <div
                              className="w-8 h-8 rounded border"
                              style={{ backgroundColor: color.color_code || "#000" }}
                            />
                          </TableCell>
                          <TableCell>{color.color_name_ar}</TableCell>
                          <TableCell className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => startEditColor(color)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteColor(color.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TabsContent>

            <TabsContent value="sizes" className="space-y-4">
              <Card className="p-4">
                <h3 className="font-bold mb-4">إضافة مقاس جديد</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <Label>المقاس</Label>
                    <Input
                      value={sizeForm.size_name}
                      onChange={(e) =>
                        setSizeForm({ ...sizeForm, size_name: e.target.value })
                      }
                      placeholder="S، M، L، XL، إلخ"
                    />
                  </div>
                  <div>
                    <Label>السعر</Label>
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      value={sizeForm.price}
                      onChange={(e) =>
                        setSizeForm({ ...sizeForm, price: parseFloat(e.target.value) || 0 })
                      }
                    />
                  </div>
                  <div>
                    <Label>الكمية</Label>
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      value={sizeForm.stock_quantity}
                      onChange={(e) =>
                        setSizeForm({ ...sizeForm, stock_quantity: parseInt(e.target.value) || 0 })
                      }
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={addSize} className="w-full">
                      <Plus className="ml-2 h-4 w-4" />
                      إضافة
                    </Button>
                  </div>
                </div>
              </Card>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">المقاس</TableHead>
                    <TableHead className="text-right">السعر</TableHead>
                    <TableHead className="text-right">الكمية</TableHead>
                    <TableHead className="text-right">الإجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sizes.map((size) => (
                    <TableRow key={size.id}>
                      {editingSizeId === size.id ? (
                        <>
                          <TableCell>
                            <Input
                              value={editSizeForm.size_name}
                              onChange={(e) => setEditSizeForm({ ...editSizeForm, size_name: e.target.value })}
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                      min="0"
                      step="any"
                              value={editSizeForm.price}
                              onChange={(e) => setEditSizeForm({ ...editSizeForm, price: parseFloat(e.target.value) || 0 })}
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                      min="0"
                      step="any"
                              value={editSizeForm.stock_quantity}
                              onChange={(e) => setEditSizeForm({ ...editSizeForm, stock_quantity: parseInt(e.target.value) || 0 })}
                            />
                          </TableCell>
                          <TableCell className="flex gap-2">
                            <Button size="sm" onClick={saveEditSize}><Check className="h-4 w-4" /></Button>
                            <Button size="sm" variant="outline" onClick={() => setEditingSizeId(null)}><X className="h-4 w-4" /></Button>
                          </TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell>{size.size_name}</TableCell>
                          <TableCell>{size.price} جنيه</TableCell>
                          <TableCell>{size.stock_quantity || 0}</TableCell>
                          <TableCell className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => startEditSize(size)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteSize(size.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TabsContent>
          </Tabs>
        )}
      </Card>
    </div>
  );
};

export default ColorSizeManagement;
