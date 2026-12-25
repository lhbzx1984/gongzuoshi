"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Coins, RefreshCw, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { POINT_RULE_LABELS, type PointRule } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function PointRulesManager() {
  const [rules, setRules] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase.from("point_rules").select("key, points");
    if (error) {
      toast.error("读取积分规则失败：" + error.message);
    }
    const map: Record<string, number> = {};
    (data ?? []).forEach((r: PointRule) => {
      map[r.key] = r.points;
    });
    setRules(map);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function save() {
    setSaving(true);
    try {
      const supabase = createClient();
      const updates = POINT_RULE_LABELS.filter((r) => rules[r.key] !== undefined).map((r) => ({
        key: r.key,
        points: Math.max(0, Number(rules[r.key]) || 0),
        updated_at: new Date().toISOString(),
      }));
      // 注意：不能用 upsert——PostgREST 的 upsert 需要 INSERT+UPDATE 两条 RLS 策略，
      // 而该表只授予了 admin UPDATE。6 个规则键在迁移时已全部写入，按 key update 即可。
      const results = await Promise.all(
        updates.map((u) =>
          supabase
            .from("point_rules")
            .update({ points: u.points, updated_at: u.updated_at })
            .eq("key", u.key)
        )
      );
      const firstError = results.find((r) => r.error)?.error;
      if (firstError) {
        toast.error("保存失败：" + firstError.message);
        return;
      }
      toast.success("积分规则已保存，之后的参加/获奖按新规则发分");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
          <RefreshCw className="h-4 w-4 animate-spin" />
          读取积分规则中…
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-4 pt-6">
          {POINT_RULE_LABELS.map((rule) => (
            <div key={rule.key} className="flex items-center gap-4">
              <div className="flex-1">
                <p className="text-sm font-medium">{rule.label}</p>
                <p className="text-xs text-muted-foreground">{rule.description}</p>
              </div>
              <div className="flex w-32 items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  value={rules[rule.key] ?? 0}
                  onChange={(e) =>
                    setRules((m) => ({ ...m, [rule.key]: Number(e.target.value) }))
                  }
                />
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Coins className="h-3.5 w-3.5" />
                  分
                </span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      <div className="flex justify-end">
        <Button onClick={save} disabled={saving}>
          <Save className="h-4 w-4" />
          {saving ? "保存中…" : "保存规则"}
        </Button>
      </div>
    </div>
  );
}
