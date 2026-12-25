import { useEffect, useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function PhotoGallery({
  images,
  index,
  onClose,
}: {
  images: string[];
  index: number | null;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(index || 0);
  useEffect(() => {
    if (index !== null) setCurrent(index);
  }, [index]);
  return (
    <Modal
      visible={index !== null}
      onRequestClose={onClose}
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        {index !== null && (
          <FlatList
            key={`${index}-${width}`}
            horizontal
            pagingEnabled
            data={images}
            initialScrollIndex={index}
            getItemLayout={(_, position) => ({
              length: width,
              offset: width * position,
              index: position,
            })}
            keyExtractor={(uri, position) => uri + position}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(event) =>
              setCurrent(Math.round(event.nativeEvent.contentOffset.x / width))
            }
            renderItem={({ item }) => (
              <Image
                source={{ uri: item }}
                style={{ width, height }}
                resizeMode="contain"
              />
            )}
          />
        )}
        <View
          style={{
            position: "absolute",
            top: insets.top + 8,
            left: 16,
            right: 12,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ color: "#fff", fontSize: 17 }}>
            Фото {current + 1} из {images.length}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Закрыть фотографии"
            onPress={onClose}
            style={{
              width: 48,
              height: 48,
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: "#0008",
            }}
          >
            <Ionicons name="close" color="#fff" size={30} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
