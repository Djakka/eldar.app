import { Text, TouchableOpacity, View } from "react-native";
import type { Friendship, Visibility } from "../services/types";
import { Chip, useSocialTheme } from "./social-ui";
export const visibilityLabels: Record<Visibility, string> = {
  public: "Всем",
  friends: "Только друзьям",
  except: "Друзьям, кроме…",
  hidden: "Только мне",
};
export default function StatusAudience({
  visibility,
  onChange,
  excluded,
  onExcluded,
  friends,
}: {
  visibility: Visibility;
  onChange: (v: Visibility) => void;
  excluded: number[];
  onExcluded: (ids: number[]) => void;
  friends: Friendship[];
}) {
  const { palette, ui } = useSocialTheme();

  const accepted = friends.filter((f) => f.status === "accepted");
  return (
    <View style={{ gap: 12 }}>
      <Text style={ui.text}>Кто увидит статус</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(Object.keys(visibilityLabels) as Visibility[]).map((v) => (
          <Chip
            key={v}
            label={visibilityLabels[v]}
            active={visibility === v}
            onPress={() => onChange(v)}
          />
        ))}
      </View>
      {visibility === "except" && (
        <View style={{ gap: 8 }}>
          <Text style={ui.muted}>
            Отметьте друзей, от которых нужно скрыть статус.
          </Text>
          {accepted.length === 0 ? (
            <Text style={ui.muted}>Пока нет подтверждённых друзей.</Text>
          ) : (
            accepted.map((f) => (
              <TouchableOpacity
                key={f.id}
                style={[ui.row, { paddingVertical: 10 }]}
                onPress={() =>
                  onExcluded(
                    excluded.includes(f.user.id)
                      ? excluded.filter((id) => id !== f.user.id)
                      : [...excluded, f.user.id],
                  )
                }
              >
                <Text style={{ color: palette.green, fontSize: 20 }}>
                  {excluded.includes(f.user.id) ? "☑" : "☐"}
                </Text>
                <Text style={ui.text}>
                  {f.user.name}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}
      {visibility === "hidden" && (
        <Text style={ui.muted}>Статус будет доступен только вам.</Text>
      )}
    </View>
  );
}
