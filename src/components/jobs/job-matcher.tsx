"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  CalendarClock,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { JobMatch } from "@/lib/types";

interface MatchResponse {
  ok?: boolean;
  jobs?: JobMatch[];
  scored?: boolean;
  note?: string | null;
  error?: string;
}

// 常用意向城市（「不限」不传参给上游接口）
const CITY_OPTIONS = [
  "不限",
  "杭州",
  "北京",
  "上海",
  "广州",
  "深圳",
  "成都",
  "重庆",
  "武汉",
  "南京",
  "西安",
  "苏州",
  "长沙",
  "合肥",
  "天津",
];

// 上游 url 字段不一定是链接，可能是「投递邮箱: xxx@xx.com」等说明文字。
// 只有合法 http(s) 绝对链接才渲染为跳转，否则作为投递方式说明展示，避免 404。
function asHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const t = raw.trim();
  return /^https?:\/\/[^\s]+$/i.test(t) ? t : null;
}

function deliveryNote(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const t = raw.trim();
  if (!t || /^https?:\/\/[^\s]+$/i.test(t)) return null;
  return t;
}

function scoreBadge(score: number | null) {
  if (score === null) return null;
  if (score >= 80) return <Badge className="bg-green-600 text-white">匹配 {score}</Badge>;
  if (score >= 60) return <Badge className="bg-amber-500 text-white">匹配 {score}</Badge>;
  return <Badge variant="secondary">匹配 {score}</Badge>;
}

export default function JobMatcher({
  defaultKeywords,
  defaultCity,
  defaultGraduationYear,
}: {
  defaultKeywords: string;
  defaultCity: string;
  defaultGraduationYear: number;
}) {
  const [keywords, setKeywords] = useState(defaultKeywords);
  const [city, setCity] = useState(defaultCity || "不限");
  const [graduationYear, setGraduationYear] = useState(String(defaultGraduationYear));
  const [educationLevel, setEducationLevel] = useState("不限");
  const [loading, setLoading] = useState(false);
  const [jobs, setJobs] = useState<JobMatch[] | null>(null);
  const [scored, setScored] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const yearOptions = (() => {
    const base = new Date().getFullYear();
    return [base, base + 1, base + 2, base + 3];
  })();

  async function match() {
    setLoading(true);
    setNote(null);
    try {
      const res = await fetch("/api/jobs/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keywords,
          city,
          graduationYear: Number(graduationYear),
          educationLevel,
        }),
      });
      const json = (await res.json()) as MatchResponse;
      if (!res.ok) {
        toast.error(json.error ?? "匹配失败");
        return;
      }
      setJobs(json.jobs ?? []);
      setScored(Boolean(json.scored));
      if (json.note) setNote(json.note);
      if ((json.jobs ?? []).length === 0 && !json.note) {
        toast.info("没有匹配到岗位，试试放宽条件");
      }
    } catch {
      toast.error("网络异常，请重试");
    } finally {
      setLoading(false);
    }
  }

  // 结果区本地搜索：按岗位名/公司/职能/城市/行业过滤（不触发上游请求）
  const filteredJobs =
    jobs && filter.trim()
      ? jobs.filter((j) =>
          [j.title, j.company, j.positions, j.cities, j.industry, j.tag]
            .join(" ")
            .toLowerCase()
            .includes(filter.trim().toLowerCase()),
        )
      : jobs;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Briefcase className="h-6 w-6" />
          校招岗位匹配
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          根据你的资料、获奖与项目经历，实时检索匹配的校招岗位。岗位数据由 offer先生校招数据开放平台提供，以各平台原始页面为准。
        </p>
      </div>

      {/* 求职意向：学生主动点击才触发检索，不做后台定时抓取 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">求职意向</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="keywords">意向岗位 / 关键词</Label>
              <Input
                id="keywords"
                placeholder="如：UI设计师 前端开发（默认取自你的技能）"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>意向城市</Label>
              <Select value={city} onValueChange={setCity}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CITY_OPTIONS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>毕业届别</Label>
              <Select value={graduationYear} onValueChange={setGraduationYear}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {yearOptions.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y} 届
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>学历要求</Label>
              <Select value={educationLevel} onValueChange={setEducationLevel}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="不限">不限</SelectItem>
                  <SelectItem value="本科">本科</SelectItem>
                  <SelectItem value="硕士">硕士</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={match} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {loading ? "正在检索与匹配…" : "匹配校招岗位"}
            </Button>
            <span className="text-xs text-muted-foreground">
              由你在「设置」页配置的大模型进行匹配评分
            </span>
          </div>
        </CardContent>
      </Card>

      {note && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Sparkles className="h-4 w-4" />
          {note}
        </p>
      )}

      {/* 结果列表：仅本次会话展示，不长期入库；支持本地关键词过滤 */}
      {jobs && jobs.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Input
              placeholder="在结果中搜索：岗位名 / 公司 / 城市 / 职能…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <span className="shrink-0 text-xs text-muted-foreground">
              {filter.trim() ? `${filteredJobs?.length ?? 0} / ${jobs.length} 条` : `共 ${jobs.length} 条`}
            </span>
          </div>
          {filteredJobs && filteredJobs.length > 0 ? (
            filteredJobs.map((job) => (
            <Card key={job.id}>
              <CardContent className="space-y-3 pt-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <p className="font-semibold leading-snug">{job.title || "未命名岗位"}</p>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" />
                        {job.company || "未知企业"}
                      </span>
                      {job.cities && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {job.cities}
                        </span>
                      )}
                      {job.endTime && (
                        <span className="flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5" />
                          截止 {job.endTime}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {scoreBadge(job.score)}
                    {asHttpUrl(job.url) && (
                      <Button size="sm" variant="outline" asChild>
                        <a href={asHttpUrl(job.url)!} target="_blank" rel="noopener noreferrer">
                          去投递
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {job.positions
                    ?.split(",")
                    .filter(Boolean)
                    .slice(0, 4)
                    .map((p) => (
                      <Badge key={p} variant="secondary" className="font-normal">
                        {p}
                      </Badge>
                    ))}
                  {job.education && <Badge variant="outline" className="font-normal">{job.education}</Badge>}
                  {job.tag && <Badge variant="outline" className="font-normal">{job.tag}</Badge>}
                </div>
                {job.reason && (
                  <p className="rounded-md bg-muted/60 px-3 py-2 text-sm">
                    <span className="font-medium text-primary">AI 匹配理由：</span>
                    {job.reason}
                  </p>
                )}
                {deliveryNote(job.url) && (
                  <p className="rounded-md bg-muted/60 px-3 py-2 text-sm">
                    <span className="font-medium text-primary">投递方式：</span>
                    {deliveryNote(job.url)}
                  </p>
                )}
                {job.source && (
                  <p className="text-xs text-muted-foreground">
                    来源：{job.source}
                    {asHttpUrl(job.announcementUrl) && (
                      <>
                        {" · "}
                        <a
                          href={asHttpUrl(job.announcementUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline underline-offset-2"
                        >
                          招聘公告
                        </a>
                      </>
                    )}
                  </p>
                )}
              </CardContent>
            </Card>
            ))
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">
              结果中没有匹配「{filter}」的岗位，换个关键词试试
            </p>
          )}
        </div>
      )}

      {jobs && jobs.length === 0 && !note && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            暂无结果，请调整意向条件后重试
          </CardContent>
        </Card>
      )}
    </div>
  );
}
