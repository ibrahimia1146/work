import { useState } from "react";
import { toast } from "sonner";
import { BookOpen, Loader2, Pencil, Plus, Save, X } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";

const WEEKDAYS = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];
const initial = {
  teacherId: "",
  courseId: "",
  branchId: "",
  roomId: "",
  lessonDate: new Date().toISOString().slice(0, 10),
  recurrenceMode: "specific",
  recurrenceEndDate: "",
  recurrenceDayOfWeek: String(new Date().getDay()),
  recurrenceDaysOfWeek: [String(new Date().getDay())],
  startTime: "17:00",
  endTime: "18:00",
  gracePeriod: "0",
  educationalStage: "",
  grade: "",
  educationSystem: "",
  academicTrack: "",
  section: "",
  groupName: "",
  maxStudents: "",
  priceSnapshot: "",
};
type AcademicFields = Pick<
  typeof initial,
  "educationalStage" | "grade" | "educationSystem" | "academicTrack" | "section"
>;

export default function Lessons() {
  const [form, setForm] = useState(initial);
  const [editingLessonId, setEditingLessonId] = useState<number | null>(null);
  const [editFields, setEditFields] = useState<AcademicFields>({
    educationalStage: "",
    grade: "",
    educationSystem: "",
    academicTrack: "",
    section: "",
  });
  const teachers = trpc.education.teachers.list.useQuery();
  const courses = trpc.education.courses.list.useQuery();
  const branches = trpc.education.branches.list.useQuery();
  const rooms = trpc.education.rooms.list.useQuery({
    branchId: form.branchId ? Number(form.branchId) : undefined,
  });
  const lessons = trpc.education.lessons.list.useQuery({});
  const academicCatalog = trpc.education.academicOptions.list.useQuery({});
  const createCourse = trpc.education.courses.create.useMutation({
    onSuccess: () => {
      toast.success("تم إنشاء المادة");
      void courses.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const update = trpc.education.lessons.update.useMutation({
    onSuccess: () => {
      toast.success("تم تحديث بيانات الحصة");
      setEditingLessonId(null);
      void lessons.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const create = trpc.education.lessons.create.useMutation({
    onSuccess: payload => {
      const createdCount =
        (payload as { createdCount?: number }).createdCount ?? 1;
      toast.success(
        createdCount > 1
          ? `تم إنشاء ${createdCount} حصص متكررة`
          : "تم إنشاء الحصة"
      );
      setForm(current => ({ ...initial, lessonDate: current.lessonDate }));
      void lessons.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const setField = (key: keyof typeof form, value: string) =>
    setForm(current => ({ ...current, [key]: value }));
  const setEditField = (key: keyof AcademicFields, value: string) =>
    setEditFields(current => ({ ...current, [key]: value }));
  const startEditing = (
    lesson: NonNullable<typeof lessons.data>[number]["lesson"]
  ) => {
    setEditingLessonId(lesson.id);
    setEditFields({
      educationalStage: lesson.educationalStage,
      grade: lesson.grade,
      educationSystem: lesson.educationSystem || "",
      academicTrack: lesson.academicTrack || "",
      section: lesson.section || "",
    });
  };
  const toggleRecurrenceDay = (day: number) =>
    setForm(current => {
      const dayValue = String(day);
      const days = current.recurrenceDaysOfWeek.includes(dayValue)
        ? current.recurrenceDaysOfWeek.filter(value => value !== dayValue)
        : [...current.recurrenceDaysOfWeek, dayValue];
      return {
        ...current,
        recurrenceDaysOfWeek: days,
        recurrenceDayOfWeek: days[0] ?? current.recurrenceDayOfWeek,
      };
    });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.teacherId || !form.courseId)
      return toast.error("اختر المدرس والمادة");
    create.mutate({
      ...form,
      teacherId: Number(form.teacherId),
      courseId: Number(form.courseId),
      recurrenceMode: form.recurrenceMode as "specific" | "weekly",
      recurrenceEndDate:
        form.recurrenceMode === "weekly" ? form.recurrenceEndDate : undefined,
      recurrenceDayOfWeek:
        form.recurrenceMode === "weekly"
          ? Number(form.recurrenceDayOfWeek)
          : undefined,
      recurrenceDaysOfWeek:
        form.recurrenceMode === "weekly"
          ? form.recurrenceDaysOfWeek.map(Number)
          : undefined,
      branchId: form.branchId ? Number(form.branchId) : null,
      roomId: form.roomId ? Number(form.roomId) : null,
      priceSnapshot: form.priceSnapshot || undefined,
      groupName: form.groupName || undefined,
      maxStudents: form.maxStudents ? Number(form.maxStudents) : undefined,
      gracePeriod: Number(form.gracePeriod),
    });
  };
  return (
    <DashboardLayout>
      <div dir="rtl" className="edu-page mx-auto max-w-7xl space-y-5">
        <header>
          <p className="text-sm font-semibold text-primary">
            Edu Hub / الجدول الدراسي
          </p>
          <h1 className="edu-page-title mt-1 font-bold">إدارة الحصص</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            اربط المدرس بالمادة والمرحلة. يمكنك إنشاء جلسة بتاريخ محدد أو توليد
            حصص أسبوعية متكررة حتى تاريخ نهاية تختاره.
          </p>
        </header>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              إنشاء حصة
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={submit}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="space-y-2">
                <Label>المدرس</Label>
                <select
                  required
                  value={form.teacherId}
                  onChange={e => setField("teacherId", e.target.value)}
                  className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                >
                  <option value="">اختر المدرس</option>
                  {teachers.data?.map(teacher => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>المادة</Label>
                <select
                  required
                  value={form.courseId}
                  onChange={e => setField("courseId", e.target.value)}
                  className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                >
                  <option value="">اختر المادة</option>
                  {courses.data?.map(course => (
                    <option key={course.id} value={course.id}>
                      {course.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>إضافة مادة سريعة</Label>
                <div className="flex gap-2">
                  <Input id="new-course" placeholder="رياضيات" />
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => {
                      const input = document.getElementById(
                        "new-course"
                      ) as HTMLInputElement;
                      if (input.value.trim())
                        createCourse.mutate({ name: input.value.trim() });
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>الفرع</Label>
                <select
                  value={form.branchId}
                  onChange={e =>
                    setForm(current => ({
                      ...current,
                      branchId: e.target.value,
                      roomId: "",
                    }))
                  }
                  className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                >
                  <option value="">بدون فرع</option>
                  {branches.data?.map(branch => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>القاعـة</Label>
                <select
                  value={form.roomId}
                  onChange={e => setField("roomId", e.target.value)}
                  className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                >
                  <option value="">بدون قاعة</option>
                  {rooms.data?.map(room => (
                    <option key={room.id} value={room.id}>
                      {room.name} · سعة {room.capacity}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>نوع الجدولة</Label>
                <select
                  value={form.recurrenceMode}
                  onChange={e => {
                    setField("recurrenceMode", e.target.value);
                    if (e.target.value === "specific")
                      setField("recurrenceEndDate", "");
                  }}
                  className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                >
                  <option value="specific">حصة بتاريخ محدد</option>
                  <option value="weekly">تكرار أسبوعي</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>تاريخ البداية</Label>
                <Input
                  required
                  type="date"
                  dir="ltr"
                  value={form.lessonDate}
                  onChange={e => setField("lessonDate", e.target.value)}
                />
              </div>
              {form.recurrenceMode === "weekly" && (
                <>
                  <div className="space-y-2">
                    <Label>تاريخ نهاية التكرار</Label>
                    <Input
                      required
                      type="date"
                      dir="ltr"
                      min={form.lessonDate}
                      value={form.recurrenceEndDate}
                      onChange={e =>
                        setField("recurrenceEndDate", e.target.value)
                      }
                    />
                  </div>
                  <fieldset className="space-y-2 sm:col-span-2">
                    <legend className="text-sm font-medium">
                      أيام التكرار الأسبوعي
                    </legend>
                    <div className="grid grid-cols-2 gap-2 rounded-xl border p-3 sm:grid-cols-4">
                      {WEEKDAYS.map((day, index) => {
                        const selected = form.recurrenceDaysOfWeek.includes(
                          String(index)
                        );
                        return (
                          <label
                            key={day}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-muted/60"
                          >
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => toggleRecurrenceDay(index)}
                              className="h-4 w-4 accent-primary"
                            />
                            <span>{day}</span>
                          </label>
                        );
                      })}
                    </div>
                    {!form.recurrenceDaysOfWeek.length && (
                      <p className="text-xs text-destructive">
                        اختر يومًا واحدًا على الأقل
                      </p>
                    )}
                  </fieldset>
                </>
              )}
              <div className="space-y-2">
                <Label>من</Label>
                <Input
                  required
                  type="time"
                  dir="ltr"
                  value={form.startTime}
                  onChange={e => setField("startTime", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>إلى</Label>
                <Input
                  required
                  type="time"
                  dir="ltr"
                  value={form.endTime}
                  onChange={e => setField("endTime", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>مهلة الحضور بالدقائق</Label>
                <Input
                  dir="ltr"
                  type="number"
                  min="0"
                  max="120"
                  value={form.gracePeriod}
                  onChange={e => setField("gracePeriod", e.target.value)}
                  placeholder="10"
                />
              </div>
              <div className="space-y-2">
                <Label>سعر مطبق اختياريًا</Label>
                <Input
                  dir="ltr"
                  inputMode="decimal"
                  value={form.priceSnapshot}
                  onChange={e => setField("priceSnapshot", e.target.value)}
                  placeholder="يأخذ سعر المدرس تلقائيًا"
                />
              </div>
              <div className="space-y-2">
                <Label>اسم المجموعة</Label>
                <Input
                  value={form.groupName}
                  onChange={e => setField("groupName", e.target.value)}
                  placeholder="مجموعة أ"
                />
              </div>
              <div className="space-y-2">
                <Label>السعة القصوى</Label>
                <Input
                  dir="ltr"
                  type="number"
                  min="1"
                  value={form.maxStudents}
                  onChange={e => setField("maxStudents", e.target.value)}
                  placeholder="30"
                />
              </div>
              <FieldSelect
                label="المرحلة"
                value={form.educationalStage}
                onChange={value =>
                  setForm(current => ({
                    ...current,
                    educationalStage: value,
                    educationSystem: "",
                    grade: "",
                    academicTrack: "",
                  }))
                }
                options={catalogOptions(academicCatalog.data, "stage")}
                placeholder="اختر المرحلة"
              />
              <FieldSelect
                label="النظام"
                value={form.educationSystem}
                onChange={value =>
                  setForm(current => ({
                    ...current,
                    educationSystem: value,
                    grade: "",
                    academicTrack: "",
                  }))
                }
                options={catalogOptions(
                  academicCatalog.data,
                  "system",
                  form.educationalStage
                )}
                disabled={!form.educationalStage}
                placeholder="اختر النظام"
              />
              <FieldSelect
                label="الصف"
                value={form.grade}
                onChange={value => setField("grade", value)}
                options={catalogOptions(
                  academicCatalog.data,
                  "grade",
                  form.educationSystem
                )}
                disabled={!form.educationSystem}
                placeholder="اختر الصف"
              />
              <FieldSelect
                label="التخصص"
                value={form.academicTrack}
                onChange={value => setField("academicTrack", value)}
                options={catalogOptions(
                  academicCatalog.data,
                  "track",
                  form.grade
                )}
                disabled={!form.grade}
                placeholder="اختر التخصص"
              />
              <FieldSelect
                label="الشعبة / القسم"
                value={form.section}
                onChange={value => setField("section", value)}
                options={catalogOptions(academicCatalog.data, "section")}
                disabled={
                  !catalogOptions(academicCatalog.data, "section").length
                }
                placeholder={
                  catalogOptions(academicCatalog.data, "section").length
                    ? "اختر الشعبة"
                    : "أضف الشعب من إعدادات التعليم"
                }
              />
              <Button
                type="submit"
                className="w-full sm:w-fit"
                disabled={create.isPending}
              >
                {create.isPending ? (
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="ml-2 h-4 w-4" />
                )}
                حفظ الحصة
              </Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>الحصص المجدولة</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {lessons.data?.map(({ lesson, teacher, course }) => (
                <article key={lesson.id} className="rounded-2xl border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold">{course.name}</h2>
                      <p className="text-sm text-muted-foreground">
                        {teacher.fullName}
                      </p>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs text-primary">
                      {lesson.status}
                    </span>
                  </div>
                  <p className="mt-3 text-sm">
                    {String(lesson.lessonDate).slice(0, 10)} ·{" "}
                    {lesson.startTime} — {lesson.endTime}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    المرحلة: {lesson.educationalStage} · الصف: {lesson.grade}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    النظام: {lesson.educationSystem || "غير محدد"} · التخصص:{" "}
                    {lesson.academicTrack || "غير محدد"} · الشعبة:{" "}
                    {lesson.section || "غير محددة"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    السعر: {lesson.priceSnapshot} جنيه
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {lesson.groupName
                      ? `المجموعة: ${lesson.groupName}`
                      : "بدون مجموعة"}{" "}
                    · السعة: {lesson.maxStudents || "غير محددة"} · مهلة الحضور:{" "}
                    {lesson.gracePeriod} دقيقة
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {lesson.roomId ? `قاعة رقم ${lesson.roomId}` : "بدون قاعة"}
                  </p>
                  {editingLessonId === lesson.id ? (
                    <div className="mt-4 space-y-3 rounded-2xl bg-muted/40 p-3">
                      <p className="text-sm font-semibold">
                        تعديل التصنيف الأكاديمي
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <FieldSelect
                          label="المرحلة"
                          value={editFields.educationalStage}
                          onChange={value =>
                            setEditFields(current => ({
                              ...current,
                              educationalStage: value,
                              educationSystem: "",
                              grade: "",
                              academicTrack: "",
                            }))
                          }
                          options={catalogOptions(
                            academicCatalog.data,
                            "stage"
                          )}
                          placeholder="اختر المرحلة"
                        />
                        <FieldSelect
                          label="النظام"
                          value={editFields.educationSystem}
                          onChange={value =>
                            setEditFields(current => ({
                              ...current,
                              educationSystem: value,
                              grade: "",
                              academicTrack: "",
                            }))
                          }
                          options={catalogOptions(
                            academicCatalog.data,
                            "system",
                            editFields.educationalStage
                          )}
                          disabled={!editFields.educationalStage}
                          placeholder="اختر النظام"
                        />
                        <FieldSelect
                          label="الصف"
                          value={editFields.grade}
                          onChange={value => setEditField("grade", value)}
                          options={catalogOptions(
                            academicCatalog.data,
                            "grade",
                            editFields.educationSystem
                          )}
                          disabled={!editFields.educationSystem}
                          placeholder="اختر الصف"
                        />
                        <FieldSelect
                          label="التخصص"
                          value={editFields.academicTrack}
                          onChange={value =>
                            setEditField("academicTrack", value)
                          }
                          options={catalogOptions(
                            academicCatalog.data,
                            "track",
                            editFields.grade
                          )}
                          disabled={!editFields.grade}
                          placeholder="اختر التخصص"
                        />
                        <FieldSelect
                          label="الشعبة / القسم"
                          value={editFields.section}
                          onChange={value => setEditField("section", value)}
                          options={catalogOptions(
                            academicCatalog.data,
                            "section"
                          )}
                          disabled={
                            !catalogOptions(academicCatalog.data, "section")
                              .length
                          }
                          placeholder="اختر الشعبة"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={
                            update.isPending ||
                            !editFields.educationalStage ||
                            !editFields.grade
                          }
                          onClick={() =>
                            update.mutate({
                              id: lesson.id,
                              educationalStage: editFields.educationalStage,
                              grade: editFields.grade,
                              educationSystem:
                                editFields.educationSystem || undefined,
                              academicTrack:
                                editFields.academicTrack || undefined,
                              section: editFields.section || undefined,
                            })
                          }
                        >
                          {update.isPending ? (
                            <Loader2 className="ml-1 h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="ml-1 h-4 w-4" />
                          )}
                          حفظ التعديل
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={update.isPending}
                          onClick={() => setEditingLessonId(null)}
                        >
                          <X className="ml-1 h-4 w-4" />
                          إلغاء
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-4"
                      onClick={() => startEditing(lesson)}
                    >
                      <Pencil className="ml-1 h-4 w-4" />
                      تعديل التصنيف الأكاديمي
                    </Button>
                  )}
                </article>
              ))}
              {!lessons.data?.length && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  لا توجد حصص بعد.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

function catalogOptions(
  options:
    | Array<{
        category: string;
        optionKey?: string;
        parentKey: string | null;
        label: string;
      }>
    | undefined,
  category: string,
  parentLabel?: string
) {
  const rows = options ?? [];
  const parentKeys = new Set(
    rows
      .filter(option => option.label === parentLabel)
      .map(option => option.optionKey)
  );
  return Array.from(
    new Set(
      rows
        .filter(
          option =>
            option.category === category &&
            (!parentLabel ||
              option.parentKey === parentLabel ||
              parentKeys.has(option.parentKey ?? ""))
        )
        .map(option => option.label)
    )
  );
}

function FieldSelect({
  label,
  value,
  onChange,
  options,
  disabled,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  disabled?: boolean;
  placeholder: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <select
        required
        className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
        value={value}
        disabled={disabled}
        onChange={event => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {Array.from(new Set(options)).map(option => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}
