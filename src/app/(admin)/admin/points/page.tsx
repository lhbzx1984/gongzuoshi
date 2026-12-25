import PointRulesManager from "@/components/admin/point-rules-manager";

export default function AdminPointsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">积分设置</h1>
        <p className="text-sm text-muted-foreground">
          学员参加活动/竞赛、获奖后按以下规则自动发放积分；分值为 0 表示该项不发分
        </p>
      </div>
      <PointRulesManager />
    </div>
  );
}
