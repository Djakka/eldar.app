const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const React = require("react");
const Renderer = require("react-test-renderer");
const ts = require("typescript");
const { act } = React;
global.IS_REACT_ACT_ENVIRONMENT = true;
const root = path.resolve(__dirname, "..");
const tick = () => new Promise((resolve) => setImmediate(resolve));
function deferred() {
  let resolve, reject;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}
function load(file, imports, globals = {}, extra = "") {
  const source = fs.readFileSync(path.join(root, file), "utf8") + extra;
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.React,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  return evaluate(code, imports, globals);
}
function evaluate(code, imports, globals = {}) {
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    React,
    console,
    URL,
    Blob,
    AbortController,
    setTimeout,
    clearTimeout,
    setImmediate,
    require(name) {
      if (!(name in imports)) throw Error("Missing test import " + name);
      return imports[name];
    },
    ...globals,
  });
  return module.exports;
}
function native() {
  const result = {
    Platform: { OS: "android" },
    Keyboard: { dismiss() {} },
    AppState: {
      currentState: "active",
      addEventListener: () => ({ remove() {} }),
    },
  };
  for (const name of [
    "ActivityIndicator",
    "FlatList",
    "Pressable",
    "ScrollView",
    "Text",
    "View",
    "Modal",
    "TextInput",
    "Image",
    "TouchableOpacity",
  ])
    result[name] = name;
  return result;
}
const theme = { palette: {}, ui: {}, wa: {}, w: {} };
const router = {
  router: {},
  useFocusEffect: (callback) => React.useEffect(callback, [callback]),
};
const apiError = (error, fallback) =>
  fallback || error.message || "Network error";

async function authFixture(getUser) {
  const store = new Map([["auth_token", "token-a"]]);
  let context, interceptor;
  const module = load("src/contexts/AuthContext.tsx", {
    react: React,
    "@react-native-async-storage/async-storage": {
      getItem: async (key) => store.get(key) || null,
      setItem: async (key, value) => {
        store.set(key, value);
      },
      removeItem: async (key) => {
        store.delete(key);
      },
    },
    "../services/api": {
      __esModule: true,
      default: {
        interceptors: {
          response: {
            use: (ok, error) => {
              interceptor = error;
              return 0;
            },
            eject() {},
          },
        },
      },
      errorMessage: apiError,
      authAPI: {
        getUser,
        logout: async () => {},
        verifyCode: async () => ({
          data: {
            token: "token-b",
            user: { id: 2, name: "B", phone: "2", account_status: "approved" },
          },
        }),
      },
    },
  });
  function Capture() {
    context = module.useAuth();
    return null;
  }
  let renderer;
  await act(async () => {
    renderer = Renderer.create(
      React.createElement(
        module.AuthProvider,
        null,
        React.createElement(Capture),
      ),
    );
    await tick();
  });
  return {
    store,
    get context() {
      return context;
    },
    get interceptor() {
      return interceptor;
    },
    async close() {
      await act(async () => renderer.unmount());
    },
  };
}

test("network failure and HTTP 503 preserve the token and allow session retry", async () => {
  for (const failure of [
    new Error("Network Error"),
    { response: { status: 503 } },
  ]) {
    let attempts = 0;
    const f = await authFixture(async () => {
      if (attempts++ === 0) throw failure;
      return { data: { id: 1, name: "A", phone: "1" } };
    });
    assert.equal(f.store.get("auth_token"), "token-a");
    assert.equal(f.context.user, null);
    assert.ok(f.context.sessionError);
    await act(async () => {
      await f.context.retrySession();
    });
    assert.equal(f.context.user.id, 1);
    assert.equal(f.context.sessionError, "");
    await f.close();
  }
});

test("an invalid token is removed, while stale 401/403 responses cannot log out the next account", async () => {
  const invalid = await authFixture(async () => {
    throw { response: { status: 401 } };
  });
  assert.equal(invalid.store.has("auth_token"), false);
  assert.equal(invalid.context.sessionError, "");
  await invalid.close();
  const f = await authFixture(async () => ({
    data: { id: 1, name: "A", phone: "1", account_status: "approved" },
  }));
  await act(async () => {
    await f.context.logout();
    await f.context.verifyCode("2", "code");
  });
  for (const status of [401, 403]) {
    await act(async () => {
      await f
        .interceptor({
          config: {
            url: "/user",
            headers: { Authorization: "Bearer token-a" },
          },
          response: { status, data: { account_status: "blocked" } },
        })
        .catch(() => {});
    });
    assert.equal(f.context.user.id, 2);
    assert.equal(f.context.user.account_status, "approved");
    assert.equal(f.store.get("auth_token"), "token-b");
  }
  await f.close();
});

test("a late restore response cannot replace a newly authenticated account", async () => {
  const old = deferred();
  const f = await authFixture(() => old.promise);
  await act(async () => {
    await f.context.verifyCode("2", "code");
  });
  await act(async () => {
    old.resolve({ data: { id: 1, name: "A", phone: "1" } });
    await tick();
  });
  assert.equal(f.context.user.id, 2);
  assert.equal(f.store.get("auth_token"), "token-b");
  await f.close();
});

test("switching accounts clears the chat list even when the new request fails", async () => {
  let user = { id: 1 };
  const second = deferred();
  const refresh = async () => {};
  const old = {
    user: { id: 101, name: "A contact" },
    last_message: {
      id: 8,
      text: "private fixture",
      created_at: "2026-12-30T00:00:00Z",
      is_mine: false,
    },
    unread_count: 0,
  };
  const Screen = load(
    "src/components/ChatsScreen.tsx",
    {
      react: React,
      "react-native": native(),
      "expo-router": router,
      "@expo/vector-icons/Ionicons": "Icon",
      "../services/api": {
        messageAPI: {
          getConversations: () =>
            user?.id === 1 ? Promise.resolve({ data: [old] }) : second.promise,
        },
        friendAPI: { getAll: async () => ({ data: [] }) },
        groupAPI: {},
        errorMessage: apiError,
      },
      "../services/chatMedia": { chatPreview: () => "" },
      "../contexts/AuthContext": { useAuth: () => ({ user }) },
      "../contexts/StatusFeedContext": {
        useStatusFeed: () => ({ groups: [], token: "test", refresh }),
      },
      "./StatusViewer": "StatusViewer",
      "./StatusComposer": "StatusComposer",
      "../config/features": { GROUPS_ENABLED: false },
      "./MessageReceipt": "Receipt",
      "./whatsapp-ui": {
        useWhatsAppTheme: () => theme,
        StatusAvatar: "Avatar",
        WAHeader: "Header",
        WAChip: "Chip",
        WAIconButton: "Button",
        WASearch: "Search",
        chatTime: () => "",
      },
    },
    { setInterval: () => 1, clearInterval() {} },
  ).default;
  let view;
  await act(async () => {
    view = Renderer.create(React.createElement(Screen));
    await tick();
  });
  assert.equal(view.root.findByType("FlatList").props.data.length, 1);
  user = null;
  await act(async () => view.update(React.createElement(Screen)));
  user = { id: 2 };
  await act(async () => view.update(React.createElement(Screen)));
  assert.equal(view.root.findAllByType("FlatList").length, 0);
  await act(async () => {
    second.reject(new Error("Network Error"));
    await tick();
  });
  assert.equal(view.root.findByType("FlatList").props.data.length, 0);
  await act(async () => view.unmount());
});

test("video stays eligible for playback when its message is taller than the viewport", () => {
  const source = fs.readFileSync(
    path.join(root, "src/components/ChatScreen.tsx"),
    "utf8",
  );
  const config = {
    viewAreaCoveragePercentThreshold: Number(
      source.match(/viewAreaCoveragePercentThreshold:\s*(\d+)/)?.[1],
    ),
  };
  const babel = require("@babel/core");
  const code = babel.transformFileSync(
    require.resolve("@react-native/virtualized-lists/Lists/ViewabilityHelper"),
    {
      babelrc: false,
      configFile: false,
      plugins: [
        require.resolve("@babel/plugin-transform-flow-strip-types"),
        require.resolve("@babel/plugin-transform-modules-commonjs"),
      ],
    },
  ).code;
  const Helper = evaluate(code, {
    "./ListMetricsAggregator": function () {},
    invariant: require("invariant"),
  }).default;
  const props = { data: [1], getItemCount: (data) => data.length };
  const visible = new Helper(config).computeViewableItems(props, 0, 600, {
    getCellMetrics: () => ({ offset: 0, length: 2500 }),
  });
  assert.equal(visible.length, 1);
});

async function voiceFixture(
  platform,
  response = Promise.resolve({
    ok: true,
    blob: async () => new Blob(["audio fixture"]),
  }),
) {
  const rn = native();
  rn.Platform.OS = platform;
  let plays = 0;
  let controller;
  const player = {
    currentStatus: {
      duration: 10,
      currentTime: 0,
      isLoaded: true,
      playing: false,
    },
    pause() {},
    play() {
      plays++;
    },
    seekTo: async () => {},
  };
  class BlobURL extends URL {
    static createObjectURL() {
      return "blob:fixture";
    }
    static revokeObjectURL() {}
  }
  const usePlayback = load("src/hooks/useChatPlayback.ts", {
    react: React,
    "react-native": rn,
    "expo-router": router,
  }).default;
  const { InlineVoiceMessage } = load(
    "src/components/ChatInlineMedia.tsx",
    {
      react: React,
      "react-native": rn,
      expo: {},
      "expo-image": {},
      "@expo/vector-icons/Ionicons": "Icon",
      "expo-video": {},
      "expo-audio": {
        setAudioModeAsync: async () => {},
        useAudioPlayer: (source) =>
          React.useMemo(() => ({ ...player }), [JSON.stringify(source)]),
        useAudioPlayerStatus: (current) => current.currentStatus,
      },
      "../config/api": { BASE_URL: "https://example.invalid" },
      "../services/chatMedia": { audioTime: () => "" },
      "./social-ui": { useSocialTheme: () => theme },
    },
    { URL: BlobURL, fetch: () => response },
  );
  function Wrapper() {
    controller = usePlayback();
    return React.createElement(InlineVoiceMessage, {
      messageId: 99,
      attachment: {
        type: "voice",
        url: "/api/messages/99/attachment",
        duration_ms: 10000,
      },
      token: "test",
      playback: controller,
    });
  }
  let view;
  await act(async () => {
    view = Renderer.create(React.createElement(Wrapper));
  });
  return {
    get plays() {
      return plays;
    },
    get controller() {
      return controller;
    },
    async tap() {
      await act(async () => {
        view.root.findByProps({ testID: "voice-play-99" }).props.onPress();
        await tick();
      });
    },
    async close() {
      await act(async () => view.unmount());
    },
  };
}

test("voice starts on the first tap on native and after web blob loading", async () => {
  for (const platform of ["android", "web"]) {
    const f = await voiceFixture(platform);
    await f.tap();
    assert.equal(f.plays, 1, platform);
    await f.close();
  }
});

test("pausing a web voice during loading prevents delayed autoplay", async () => {
  const response = deferred();
  const f = await voiceFixture("web", response.promise);
  await f.tap();
  await act(async () => f.controller.stop());
  await act(async () => {
    response.resolve({
      ok: true,
      blob: async () => new Blob(["audio fixture"]),
    });
    await tick();
  });
  assert.equal(f.plays, 0);
  await f.close();
});

test("videos load without autoplay and start only on a tap on web and native", async () => {
  for (const platform of ["web", "android"]) {
    const rn = native();
    rn.Platform.OS = platform;
    let plays = 0;
    let replacements = 0;
    const initialSources = [];
    const usePlayback = load("src/hooks/useChatPlayback.ts", {
      react: React,
      "react-native": rn,
      "expo-router": router,
    }).default;
    class BlobURL extends URL {
      static createObjectURL() {
        return "blob:video-fixture";
      }
      static revokeObjectURL() {}
    }
    const { InlineVideoMessage } = load(
      "src/components/ChatInlineMedia.tsx",
      {
        react: React,
        "react-native": rn,
        expo: {
          useEvent: (player, event, initial) => initial || {},
          useEventListener() {},
        },
        "expo-image": {},
        "@expo/vector-icons/Ionicons": "Icon",
        "expo-audio": { setAudioModeAsync: async () => {} },
        "expo-video": {
          VideoView: "Video",
          useVideoPlayer: (source, setup) =>
            React.useMemo(() => {
              initialSources.push(source);
              const player = {
                duration: 5,
                currentTime: 0,
                status: "readyToPlay",
                playing: false,
                pause() {},
                play() {
                  plays++;
                },
                replaceAsync: async () => {
                  replacements++;
                  if (platform === "web") plays++;
                },
                generateThumbnailsAsync: async () => [],
              };
              setup(player);
              return player;
            }, [JSON.stringify(source)]),
        },
        "../config/api": { BASE_URL: "https://example.invalid" },
        "../services/chatMedia": { audioTime: () => "" },
        "./social-ui": { useSocialTheme: () => theme },
      },
      {
        URL: BlobURL,
        fetch: async () => ({
          ok: true,
          blob: async () => new Blob(["video"]),
        }),
      },
    );
    function Wrapper() {
      const playback = usePlayback();
      return React.createElement(InlineVideoMessage, {
        messageId: 77,
        attachment: {
          type: "video",
          url: "/api/messages/77/attachment",
          duration_ms: 5000,
        },
        token: "test",
        visible: true,
        playback,
      });
    }
    let view;
    await act(async () => {
      view = Renderer.create(React.createElement(Wrapper));
      await tick();
    });
    assert.equal(plays, 0, platform + " must not autoplay on source load");
    assert.equal(replacements, platform === "web" ? 0 : 1);
    if (platform === "web")
      assert.equal(initialSources.at(-1).uri, "blob:video-fixture");
    else assert.equal(initialSources[0], null);
    await act(async () => {
      view.root.findByProps({ testID: "video-play-77" }).props.onPress();
      await tick();
    });
    assert.equal(plays, 1, platform + " tap must start playback");
    await act(async () => view.unmount());
  }
});

test("status editing removes former friends from exclusions and preserves current ones", async () => {
  let saved;
  const rn = native();
  const Screen = load("src/components/StatusComposer.tsx", {
    react: React,
    "react-native": rn,
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
    },
    "@expo/vector-icons/Ionicons": "Icon",
    "expo-image-picker": {},
    "./StatusMediaImage": "MediaImage",
    "./KeyboardScreen": "KeyboardScreen",
    "../services/mediaUpload": { MAX_ALBUM_SIZE: 10 },
    "../services/clientId": {},
    "../services/api": {
      errorMessage: apiError,
      mediaUrl: (uri) => uri,
      friendAPI: {
        getAll: async () => ({
          data: [
            {
              id: 2,
              status: "accepted",
              user: { id: 1000, name: "Current friend" },
            },
          ],
        }),
      },
      statusAPI: {
        getCategories: async () => ({ data: [{ id: 1, name: "General" }] }),
        update: async (id, data) => {
          saved = data;
        },
      },
    },
    "../contexts/StatusFeedContext": {
      useStatusFeed: () => ({ token: "test" }),
    },
    "./whatsapp-ui": {
      WAChip: "Chip",
      WAIconButton: "Button",
      useWhatsAppTheme: () => theme,
    },
  }).default;
  const props = {
    visible: true,
    editing: {
      id: 11,
      type: "image",
      media_url: "/api/statuses/11/media",
      caption: "Fixture",
      categories: [{ id: 1, name: "General" }],
      visibility: "except",
      excluded_user_ids: [999, 1000],
    },
    onClose() {},
    onSaved() {},
  };
  let view;
  await act(async () => {
    view = Renderer.create(React.createElement(Screen, props));
    await tick();
  });
  const button = view.root
    .findAllByType("Pressable")
    .find((node) =>
      node
        .findAllByType("Text")
        .some((text) => text.children.join("") === "Сохранить"),
    );
  await act(async () => button.props.onPress());
  assert.deepEqual(Array.from(saved.excluded_user_ids), [1000]);
  await act(async () => view.unmount());
});

test("business photos are prepared before upload rather than posting raw HEIC", async () => {
  let prepared = 0,
    appended;
  const rn = native();
  const profile = { id: 1, name: "Owner", business_name: "Shop", photos: [] };
  const Screen = load(
    "src/app/(tabs)/business.tsx",
    {
      react: React,
      "react-native": rn,
      "expo-router": router,
      "react-native-safe-area-context": {
        useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
      },
      "@expo/vector-icons/Ionicons": "Icon",
      "../../contexts/AuthContext": { useAuth: () => ({ user: { id: 1 } }) },
      "../../components/BusinessProfileDetails": "Details",
      "../../components/LocationField": "Location",
      "../../components/KeyboardScreen": "KeyboardScreen",
      "../../components/social-ui": { useSocialTheme: () => theme },
      "../../services/api": {
        errorMessage: apiError,
        businessAPI: {
          getMine: async () => ({ data: profile }),
          uploadCover: async () => ({ data: { cover_image: "/fixture.jpg" } }),
        },
      },
      "../../services/mediaUpload": {
        chooseLibrary: async () => ({
          canceled: false,
          assets: [{ uri: "raw.heic", mimeType: "image/heic" }],
        }),
        preparePickedAsset: async (asset) => {
          assert.equal(asset.mimeType, "image/heic");
          prepared++;
          return { uri: "prepared.jpg", mimeType: "image/jpeg", fileSize: 100 };
        },
        appendMedia: async (form, field, asset) => {
          appended = { field, asset };
        },
      },
    },
    { FormData },
  ).default;
  let view;
  await act(async () => {
    view = Renderer.create(React.createElement(Screen));
    await tick();
  });
  await act(async () => {
    view.root.findByType("Details").props.editor.changeCover();
    await tick();
  });
  assert.equal(prepared, 1);
  assert.equal(appended.asset.mimeType, "image/jpeg");
  assert.equal(appended.field, "cover");
  await act(async () => view.unmount());
});

test("patched routing dependencies preserve Cyrillic and repeated URL parameters", () => {
  const qs = require("query-string");
  const parsed = qs.parse(qs.stringify({ name: "Тест", tag: ["a", "b"] }));
  assert.equal(parsed.name, "Тест");
  assert.deepEqual(parsed.tag, ["a", "b"]);
  assert.ok(
    require("glob").globSync("src/app/*.tsx", { cwd: root }).length > 0,
  );
  assert.ok(require("@expo/ngrok"));
});
