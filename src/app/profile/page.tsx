"use client";
// "Profil" (design v4 Profile): the title bar with the settings gear, the learner (avatar letter in their colour,
// name, grade · since, "Ustozi: Ziyo"), "Statistika" (streak · XP · level · worlds) and the first three achievements
// with "Hammasi" (→ /rewards). Achievements beyond what the server knows are device-local stubs
// (src/lib/client/progress.ts).
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { RoundButton } from "@/components/ui/RoundButton";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { StatTile, TopHud } from "@/components/ui/v4";
import { AchievementRow } from "@/components/screens/AchievementList";
import { AVATAR_BG, tutorArt, v4Tutor } from "@/components/screens/art";
import { GUEST_NAME } from "@/config/brand";
import { getCharacter } from "@/config/characters";
import { SUBJECTS, subjectSkills } from "@/config/subjects";
import { useMe } from "@/lib/client/me";
import { achievements, getAvatarColor, joinedAt, type AvatarColor } from "@/lib/client/progress";
import { sx } from "@/i18n/uz-screens";

const MONTHS = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];

export default function ProfilePage() {
  const router = useRouter();
  const { user, mastery, lessonsFinished, load, loaded } = useMe();
  const [color, setColor] = useState<AvatarColor>("brand");
  const [since, setSince] = useState("");
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
    setColor(getAvatarColor());
    const d = joinedAt();
    setSince(`${MONTHS[d.getMonth()]} ${d.getFullYear()}`);
  }, [load, router]);

  // worlds = live subjects; visited = the learner has mastery on one of its skills
  const worlds = useMemo(() => {
    const live = SUBJECTS.filter((s) => s.status !== "soon");
    const visited = live.filter((s) => subjectSkills(s.id).some((k) => (mastery[k.id] ?? 0) > 0)).length;
    return { visited: Math.max(1, visited), total: live.length + 3 };
  }, [mastery]);
  const list = useMemo(() => achievements({ streak: user?.streak ?? 0, lessonsFinished, worldsVisited: worlds.visited }), [user?.streak, lessonsFinished, worlds.visited]);

  if (!loaded || !user) return <SkeletonPage />;
  const name = user.nickname || GUEST_NAME;
  const tutor = v4Tutor(user.characterId);

  return (
    <div>
      <TopHud title={sx.profile.title} className="sticky top-0 z-20" right={<RoundButton tone="plain" icon={<Icon name="gear" size={26} />} label={sx.profile.settings} href="/settings" />} />
      <div className="px-5 pt-5 pb-6">
        <section className="flex items-center gap-4">
          <span className="grid h-[88px] w-[88px] flex-none place-items-center rounded-pill border-4 border-brand-soft text-[38px] font-black text-white" style={{ background: AVATAR_BG[color] }} aria-hidden>
            {(name.trim()[0] ?? "A").toUpperCase()}
          </span>
          <div className="min-w-0">
            <h2 className="m-0 truncate text-[26px] leading-tight font-black">{name}</h2>
            <p className="m-0 text-[14px] font-bold text-mut">{sx.profile.gradeSince(user.grade, since)}</p>
            <Link href="/tutors" className="ui-ring mt-1 inline-flex min-h-tap items-center gap-2 rounded-sm text-[14px] font-extrabold text-ink-2 no-underline">
              <img src={tutorArt(tutor, "idle_face")} alt="" width={24} height={24} className="v4-avatar" style={{ width: 24, height: 24 }} />
              {sx.profile.tutor(getCharacter(tutor).name)}
            </Link>
          </div>
        </section>

        <h2 className="m-0 mt-6 mb-3 text-[19px] font-black">{sx.profile.stats}</h2>
        <div className="grid grid-cols-2 gap-3">
          <StatTile variant="card" tone="streak" icon="flame" value={user.streak} label={sx.profile.streak} />
          <StatTile variant="card" tone="xp" icon="bolt" value={user.xp} label={sx.profile.xp} />
          <StatTile variant="card" tone="brand" icon="trophy" value={user.level} label={sx.profile.level} />
          <StatTile variant="card" tone="success" icon="globe" value={`${worlds.visited} / ${worlds.total}`} label={sx.profile.worlds} />
        </div>

        <div className="mt-6 mb-2 flex items-center justify-between">
          <h2 className="m-0 text-[19px] font-black">{sx.profile.achievements}</h2>
          <Link href="/rewards" className="ui-ring inline-flex min-h-tap items-center px-1 text-[14px] font-black tracking-wide text-brand uppercase no-underline">
            {sx.profile.all}
          </Link>
        </div>
        <ul className="v4s-card m-0 list-none divide-y-2 divide-line px-4 py-1" data-testid="profile-achievements">
          {list.slice(0, 3).map((a) => (
            <AchievementRow key={a.id} a={a} />
          ))}
        </ul>
      </div>
    </div>
  );
}
