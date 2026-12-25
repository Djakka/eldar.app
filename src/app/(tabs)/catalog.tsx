import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppTheme } from "../../contexts/AppThemeContext";
import { useAuth } from "../../contexts/AuthContext";
import { useStatusFeed } from "../../contexts/StatusFeedContext";
import { errorMessage, listingsAPI } from "../../services/api";
import { listingTypes } from "../../services/listings";
import type { ListingItem, StatusGroup } from "../../services/types";
import ListingCard from "../../components/ListingCard";
import StatusViewer from "../../components/StatusViewer";
import { WAChip, WAIconButton, WASearch } from "../../components/whatsapp-ui";
import KeyboardDoneBar from "../../components/KeyboardDoneBar";

const sortOptions = [
  { key: "newest", label: "Сначала новые" },
  { key: "oldest", label: "Сначала старые" },
  { key: "cheapest", label: "Сначала дешевле" },
  { key: "expensive", label: "Сначала дороже" },
  { key: "title", label: "По названию" },
];

export default function CatalogScreen() {
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const feed = useStatusFeed();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showSort, setShowSort] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ city: "", min: "", max: "" });
  const [draftFilters, setDraftFilters] = useState(filters);
  const [filterError, setFilterError] = useState("");
  const activeFilters =
    [filters.city, filters.min, filters.max].filter(Boolean).length +
    (type ? 1 : 0);
  const [viewing, setViewing] = useState<StatusGroup | null>(null);
  const [reload, setReload] = useState(0);
  const columns = viewMode === "list" ? 1 : width >= 900 ? 3 : 2;
  const cardWidth = (Math.min(width, 1100) - 32 - (columns - 1) * 12) / columns;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      const timer = setTimeout(
        async () => {
          try {
            const response = await listingsAPI.getAll({
              search: search.trim() || undefined,
              type: type || undefined,
              sort: sortBy,
              city: filters.city.trim() || undefined,
              min_price: filters.min || undefined,
              max_price: filters.max || undefined,
            });
            if (active) {
              setListings(response.data);
              setError("");
            }
          } catch (error) {
            if (active) setError(errorMessage(error));
          } finally {
            if (active) {
              setLoading(false);
              setRefreshing(false);
            }
          }
        },
        search.trim() ? 250 : 0,
      );
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [search, type, sortBy, reload, filters]),
  );
  useFocusEffect(
    useCallback(() => {
      void feed.refresh();
    }, [feed.refresh]),
  );

  const add = () => router.push(user ? "/listing/create" : "/login");
  const closeViewer = useCallback(() => {
    setViewing(null);
    void feed.refresh();
  }, [feed.refresh]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          paddingTop: insets.top + 14,
          paddingHorizontal: 16,
          paddingBottom: 14,
          gap: 16,
          width: "100%",
          maxWidth: 1100,
          alignSelf: "center",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text
              style={{ color: colors.text, fontSize: 32, fontWeight: "700" }}
            >
              Каталог
            </Text>
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: 4 }}>
              Товары и услуги от людей и магазинов
            </Text>
          </View>
          <WAIconButton
            name="add"
            label="Добавить объявление"
            borderRadius={0}
            green
            onPress={add}
            size={46}
          />
        </View>
        <WASearch
          borderRadius={0}
          value={search}
          onChangeText={setSearch}
          placeholder="Объявление или магазин"
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          <WAChip
            label="Все"
            active={!type}
            onPress={() => setType("")}
            borderRadius={0}
          />
          {listingTypes.map((option) => (
            <WAChip
              key={option.key}
              borderRadius={0}
              label={option.label}
              active={type === option.key}
              onPress={() => setType(option.key)}
            />
          ))}
        </ScrollView>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Фильтры объявлений"
            testID="listing-filters"
            onPress={() => {
              Keyboard.dismiss();
              setDraftFilters(filters);
              setFilterError("");
              setShowFilters(true);
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              paddingVertical: 10,
              paddingHorizontal: 8,
              borderWidth: 1,
              borderColor: colors.line,
            }}
          >
            <Ionicons name="options-outline" size={20} color={colors.green} />
            <Text style={{ color: colors.green, fontWeight: "600" }}>
              Фильтры{activeFilters ? ` · ${activeFilters}` : ""}
            </Text>
          </Pressable>
          <Text style={{ color: colors.muted, flex: 1, fontSize: 13 }}>
            Найдено {listings.length}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Сортировка объявлений"
            onPress={() => setShowSort(true)}
            style={{
              flexDirection: "row",
              gap: 5,
              alignItems: "center",
              padding: 5,
            }}
          >
            <Ionicons name="swap-vertical" size={17} color={colors.muted} />
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              {sortOptions.find((option) => option.key === sortBy)?.label}
            </Text>
          </Pressable>
          <WAIconButton
            name={viewMode === "grid" ? "list-outline" : "grid-outline"}
            label={viewMode === "grid" ? "Показать списком" : "Показать сеткой"}
            size={34}
            borderRadius={0}
            onPress={() => setViewMode(viewMode === "grid" ? "list" : "grid")}
          />
        </View>
      </View>
      {!!error && (
        <Pressable
          onPress={() => setReload((value) => value + 1)}
          style={{ padding: 16, backgroundColor: colors.errorBg }}
        >
          <Text style={{ color: colors.errorText }}>
            {error} Нажмите, чтобы повторить.
          </Text>
        </Pressable>
      )}
      {loading && !refreshing ? (
        <ActivityIndicator style={{ marginTop: 45 }} color={colors.green} />
      ) : (
        <FlatList
          style={{ width: "100%", maxWidth: 1100, alignSelf: "center" }}
          key={`${viewMode}-${columns}`}
          numColumns={columns}
          data={listings}
          keyExtractor={(listing) => String(listing.id)}
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            setReload((value) => value + 1);
          }}
          columnWrapperStyle={columns > 1 ? { gap: 12 } : undefined}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 4,
            paddingBottom: 120,
            gap: 12,
          }}
          renderItem={({ item }) => (
            <ListingCard
              item={item}
              width={cardWidth}
              layout={viewMode}
              onPress={() =>
                router.push({
                  pathname: "/listing/[listingId]",
                  params: { listingId: item.id },
                })
              }
              onViewStatus={setViewing}
            />
          )}
          ListEmptyComponent={
            <View style={{ alignItems: "center", padding: 30, gap: 14 }}>
              <Ionicons
                name="storefront-outline"
                size={56}
                color={colors.muted}
              />
              <Text
                style={{ color: colors.text, fontSize: 20, fontWeight: "600" }}
              >
                {search || type
                  ? "Объявления не найдены"
                  : "Первое объявление может быть вашим"}
              </Text>
              <Text
                style={{
                  color: colors.muted,
                  textAlign: "center",
                  lineHeight: 22,
                }}
              >
                {search || type
                  ? "Попробуйте изменить поиск или выбрать другой раздел."
                  : "Добавьте товар или услугу. Покупатели смогут посмотреть ваш профиль и написать вам."}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={add}
                style={{
                  paddingHorizontal: 22,
                  paddingVertical: 13,
                  borderRadius: 0,
                  backgroundColor: colors.green,
                }}
              >
                <Text style={{ color: colors.onAccent, fontWeight: "600" }}>
                  Добавить объявление
                </Text>
              </Pressable>
            </View>
          }
        />
      )}
      <Modal
        visible={showSort}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSort(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: colors.panel,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 24,
              paddingBottom: Math.max(24, insets.bottom),
            }}
          >
            <Text
              style={{
                color: colors.text,
                fontSize: 22,
                fontWeight: "600",
                marginBottom: 14,
              }}
            >
              Сортировка
            </Text>
            {sortOptions.map((option) => (
              <Pressable
                accessibilityRole="button"
                key={option.key}
                onPress={() => {
                  setSortBy(option.key);
                  setShowSort(false);
                }}
                style={{
                  paddingVertical: 16,
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text style={{ color: colors.text, fontSize: 17 }}>
                  {option.label}
                </Text>
                {sortBy === option.key && (
                  <Ionicons name="checkmark" size={22} color={colors.green} />
                )}
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowSort(false)}
              style={{ padding: 15, alignItems: "center" }}
            >
              <Text style={{ color: colors.muted }}>Закрыть</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal
        visible={showFilters}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => {
          Keyboard.dismiss();
          setShowFilters(false);
        }}
      >
        <KeyboardAvoidingView
          enabled={Platform.OS === "ios"}
          behavior="padding"
          style={{
            flex: 1,
            backgroundColor: colors.bg,
            paddingTop: insets.top + 16,
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ padding: 20, gap: 18 }}
          >
            <Text
              style={{ color: colors.text, fontSize: 26, fontWeight: "700" }}
            >
              Фильтры объявлений
            </Text>
            <Text style={{ color: colors.muted }}>Тип объявления</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <WAChip
                label="Все"
                active={!type}
                onPress={() => setType("")}
                borderRadius={0}
              />
              {listingTypes.map((option) => (
                <WAChip
                  key={option.key}
                  label={option.label}
                  active={type === option.key}
                  onPress={() => setType(option.key)}
                  borderRadius={0}
                />
              ))}
            </View>
            <Text style={{ color: colors.muted }}>Город</Text>
            <TextInput
              accessibilityLabel="Город в фильтре"
              value={draftFilters.city}
              onChangeText={(city) =>
                setDraftFilters((current) => ({ ...current, city }))
              }
              style={{
                backgroundColor: colors.field,
                color: colors.text,
                padding: 14,
                fontSize: 17,
              }}
              placeholder="Любой город"
              placeholderTextColor={colors.muted}
            />
            <Text style={{ color: colors.muted }}>Цена, ₽</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {(
                [
                  ["min", "От"],
                  ["max", "До"],
                ] as const
              ).map(([key, placeholder]) => (
                <TextInput
                  key={key}
                  accessibilityLabel={`Цена ${placeholder.toLowerCase()}`}
                  value={draftFilters[key]}
                  onChangeText={(value) =>
                    setDraftFilters((current) => ({
                      ...current,
                      [key]: value.replace(",", "."),
                    }))
                  }
                  keyboardType="decimal-pad"
                  inputAccessoryViewID={
                    Platform.OS === "ios"
                      ? "catalog-filter-keyboard"
                      : undefined
                  }
                  maxLength={13}
                  placeholder={placeholder}
                  placeholderTextColor={colors.muted}
                  style={{
                    flex: 1,
                    backgroundColor: colors.field,
                    color: colors.text,
                    padding: 14,
                    fontSize: 17,
                  }}
                />
              ))}
            </View>
            <Text style={{ color: colors.muted }}>Сортировка</Text>
            {sortOptions.map((option) => (
              <Pressable
                key={option.key}
                onPress={() => setSortBy(option.key)}
                style={{
                  paddingVertical: 12,
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text style={{ color: colors.text }}>{option.label}</Text>
                {sortBy === option.key && (
                  <Ionicons name="checkmark" size={22} color={colors.green} />
                )}
              </Pressable>
            ))}
          </ScrollView>
          {!!filterError && (
            <Text style={{ color: colors.errorText, padding: 16 }}>
              {filterError}
            </Text>
          )}
          <View
            style={{
              padding: 20,
              paddingBottom: Math.max(20, insets.bottom),
              gap: 12,
            }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const { min, max } = draftFilters;
                if (
                  (min &&
                    (!/^\d+(\.\d{1,2})?$/.test(min) ||
                      Number(min) > 9999999999.99)) ||
                  (max &&
                    (!/^\d+(\.\d{1,2})?$/.test(max) ||
                      Number(max) > 9999999999.99))
                ) {
                  setFilterError("Укажите корректные цены.");
                  return;
                }
                if (min && max && Number(max) < Number(min)) {
                  setFilterError("Цена «до» должна быть не меньше цены «от».");
                  return;
                }
                Keyboard.dismiss();
                setFilters(draftFilters);
                setShowFilters(false);
              }}
              style={{
                padding: 16,
                alignItems: "center",
                backgroundColor: colors.green,
              }}
            >
              <Text
                style={{
                  color: colors.onAccent,
                  fontWeight: "600",
                  fontSize: 17,
                }}
              >
                Показать объявления
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Keyboard.dismiss();
                const empty = { city: "", min: "", max: "" };
                setFilters(empty);
                setDraftFilters(empty);
                setType("");
                setSortBy("newest");
                setShowFilters(false);
              }}
              style={{ padding: 10, alignItems: "center" }}
            >
              <Text style={{ color: colors.green }}>Сбросить фильтры</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Keyboard.dismiss();
                setShowFilters(false);
              }}
              style={{ padding: 10, alignItems: "center" }}
            >
              <Text style={{ color: colors.muted }}>Закрыть</Text>
            </Pressable>
          </View>
          <KeyboardDoneBar id="catalog-filter-keyboard" />
        </KeyboardAvoidingView>
      </Modal>
      <StatusViewer
        group={viewing}
        token={feed.token}
        mine={false}
        onClose={closeViewer}
        onViewed={feed.markViewed}
      />
    </View>
  );
}
