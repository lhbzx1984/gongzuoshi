// 与 supabase/schema.sql 对应的数据库类型定义
export type Role = "member" | "admin";
export type ActivityType = "活动" | "竞赛";
export type AwardLevel = "国家级" | "省级" | "市级" | "校级";
export type EnrollmentStatus = "在读" | "休学" | "毕业";

export interface Semester {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  name: string | null;
  student_no: string | null;
  birth_date: string | null;
  major: string | null;
  grade: string | null;
  class: string | null;
  enrollment_status: EnrollmentStatus;
  skills: string[];
  avatar_url: string | null;
  current_semester_id: string | null;
  role: Role;
  created_at: string;
  updated_at: string;
}

export interface Invite {
  id: string;
  code: string;
  role: Role;
  created_by: string | null;
  starts_at: string;
  used_by: string | null;
  used_at: string | null;
  used_count: number;
  expires_at: string | null;
  created_at: string;
}

export interface PointRule {
  key: string;
  points: number;
  updated_at: string;
}

export type PointCategory = "活动" | "竞赛" | "获奖";

export interface PointRecord {
  id: string;
  user_id: string;
  points: number;
  category: PointCategory;
  reason: string;
  source_type: string;
  source_id: string | null;
  created_at: string;
}

export const POINT_RULE_LABELS: { key: string; label: string; description: string }[] = [
  { key: "activity_join", label: "参加活动", description: "学员报名参加一场工作室活动" },
  { key: "competition_join", label: "参加竞赛", description: "学员报名参加一场竞赛" },
  { key: "award_school", label: "校级获奖", description: "获得校级奖项时额外加分" },
  { key: "award_city", label: "市级获奖", description: "获得市级奖项时额外加分" },
  { key: "award_province", label: "省级获奖", description: "获得省级奖项时额外加分" },
  { key: "award_national", label: "国家级获奖", description: "获得国家级奖项时额外加分" },
];

export interface Activity {
  id: string;
  title: string;
  description: string | null;
  type: ActivityType;
  activity_date: string | null;
  location: string | null;
  semester_id: string | null;
  cover_url: string | null;
  created_by: string | null;
  created_at: string;
}

export interface ActivityPhoto {
  id: string;
  activity_id: string;
  image_url: string;
  uploaded_by: string | null;
  created_at: string;
}

export interface ActivityParticipant {
  id: string;
  activity_id: string;
  user_id: string;
  created_at: string;
}

export interface Work {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  link: string | null;
  semester_id: string | null;
  created_at: string;
}

export interface WorkWithUser extends Work {
  profile: Pick<Profile, "id" | "name" | "avatar_url"> | null;
}

export interface Award {
  id: string;
  user_id: string;
  title: string;
  level: AwardLevel;
  award_date: string | null;
  semester_id: string | null;
  description: string | null;
  photo_url: string | null;
  created_at: string;
}

// 联合查询辅助类型
export interface AwardWithUser extends Award {
  profile: Pick<Profile, "id" | "name" | "avatar_url" | "major"> | null;
}

export interface ActivityWithStats extends Activity {
  semester: Pick<Semester, "id" | "name"> | null;
  photo_count: number;
}

export interface UserSettings {
  user_id: string;
  llm_base_url: string;
  llm_model_id: string;
  llm_api_key: string;
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_pass: string;
  smtp_from: string;
  updated_at: string;
}

export const AWARD_LEVELS: AwardLevel[] = ["国家级", "省级", "市级", "校级"];
export const ENROLLMENT_STATUSES: EnrollmentStatus[] = ["在读", "休学", "毕业"];

// ---------- 校招岗位匹配（offer先生开放平台） ----------
// 岗位数据只在会话内展示，不落地入库；投递一律跳转平台原始链接
export interface CampusJob {
  id: string;
  title: string;
  company: string;
  tag: string;
  industry: string;
  companyType: string;
  positions: string;
  cities: string;
  education: string;
  graduationNote: string;
  beginTime: string;
  endTime: string;
  url: string;
  announcementUrl: string;
  source: string;
  updateTime: string;
}

export interface JobMatch extends CampusJob {
  score: number | null;
  reason: string | null;
}
