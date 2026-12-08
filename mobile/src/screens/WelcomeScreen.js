import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { colors, shadow } from "../theme";
import { Icon, SAFE_TOP_PAD, ScalePress, WarmGlow, useReducedMotion } from "../components/ui";

const WORDMARK = require("../../assets/kusinapp-wordmark.png");

const SLIDES = [
  {
    key: "welcome",
    image: require("../../assets/welcome-family.png"),
    caption: "Your personal digital sous-chef to make\nhard days easy.",
  },
  {
    key: "recipes",
    title: "Easy Recipes for you",
    image: require("../../assets/onboard-cooking.png"),
    caption: "Discover delicious, budget-friendly local\nmeals tailored to your pantry.",
  },
  {
    key: "time",
    title: "Save your time and\nenergy",
    image: require("../../assets/onboard-bowl.png"),
    caption: "Smart grocery lists and auto-tracking\nthat do the thinking for you.",
  },
];

const AUTO_ADVANCE_MS = 4000;

export default function WelcomeScreen({ onLogin, onSignup }) {
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const scrollX = useRef(new Animated.Value(0)).current;
  const listRef = useRef(null);
  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [paused, setPaused] = useState(false);

  const heroEnter = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const bottomEnter = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      heroEnter.setValue(1);
      bottomEnter.setValue(1);
      return undefined;
    }
    const anim = Animated.parallel([
      Animated.timing(heroEnter, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(100),
        Animated.timing(bottomEnter, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [heroEnter, bottomEnter, reducedMotion]);

  // Automatic slide switching — pauses under OS Reduce Motion, manual drag, or Pause toggle
  useEffect(() => {
    if (dragging || paused || reducedMotion) return undefined;
    const t = setTimeout(() => {
      const next = (index + 1) % SLIDES.length;
      listRef.current?.scrollToOffset({ offset: next * width, animated: !reducedMotion });
      setIndex(next);
    }, AUTO_ADVANCE_MS);
    return () => clearTimeout(t);
  }, [index, dragging, paused, reducedMotion, width]);

  const jumpToSlide = (targetIdx) => {
    listRef.current?.scrollToOffset({ offset: targetIdx * width, animated: !reducedMotion });
    setIndex(targetIdx);
  };

  const renderSlide = ({ item, index: i }) => {
    const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
    const imgScale = scrollX.interpolate({
      inputRange,
      outputRange: [0.92, 1, 0.92],
      extrapolate: "clamp",
    });
    const fade = scrollX.interpolate({
      inputRange,
      outputRange: [0.25, 1, 0.25],
      extrapolate: "clamp",
    });

    return (
      <View style={[styles.slide, { width }]}>
        <Animated.View style={[styles.titleWrap, { opacity: fade }]}>
          {item.title ? (
            <Text style={styles.title}>{item.title}</Text>
          ) : (
            <View style={styles.welcomeRow}>
              <Text style={styles.title}>Welcome to</Text>
              <Image
                source={WORDMARK}
                style={styles.wordmark}
                resizeMode="contain"
                accessibilityLabel="KusinApp"
              />
            </View>
          )}
        </Animated.View>

        <View style={styles.imageArea}>
          <WarmGlow size={width * 0.84} />
          <Animated.Image
            source={item.image}
            resizeMode="contain"
            style={[
              styles.image,
              {
                width: width * 0.66,
                height: width * 0.66,
                opacity: fade,
                transform: reducedMotion ? [] : [{ scale: imgScale }],
              },
            ]}
          />
        </View>

        <Animated.Text style={[styles.caption, { opacity: fade }]}>{item.caption}</Animated.Text>
      </View>
    );
  };

  const heroTranslateY = heroEnter.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });
  const bottomTranslateY = bottomEnter.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 0],
  });

  return (
    <SafeAreaView style={styles.container}>
      <Animated.View
        style={{
          flex: 1,
          opacity: heroEnter,
          transform: reducedMotion ? [] : [{ translateY: heroTranslateY }],
        }}
      >
        <Animated.FlatList
          ref={listRef}
          data={SLIDES}
          keyExtractor={(s) => s.key}
          renderItem={renderSlide}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { x: scrollX } } }],
            { useNativeDriver: false }
          )}
          scrollEventThrottle={16}
          onScrollBeginDrag={() => setDragging(true)}
          onMomentumScrollEnd={(e) => {
            const newIdx = Math.round(e.nativeEvent.contentOffset.x / width);
            setIndex(newIdx);
            setDragging(false);
          }}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          style={{ flex: 1 }}
        />
      </Animated.View>

      <Animated.View
        style={{
          opacity: bottomEnter,
          transform: reducedMotion ? [] : [{ translateY: bottomTranslateY }],
        }}
      >
        <View style={styles.controlsRow}>
          <View style={styles.dots}>
            {SLIDES.map((s, i) => {
              const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
              const w = scrollX.interpolate({
                inputRange,
                outputRange: [8, 28, 8],
                extrapolate: "clamp",
              });
              const bg = scrollX.interpolate({
                inputRange,
                outputRange: [colors.borderStrong, colors.ink, colors.borderStrong],
                extrapolate: "clamp",
              });
              return (
                <ScalePress
                  key={s.key}
                  onPress={() => jumpToSlide(i)}
                  accessibilityRole="tab"
                  accessibilityLabel={`Slide ${i + 1} of ${SLIDES.length}`}
                  accessibilityState={{ selected: index === i }}
                  hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                >
                  <Animated.View style={[styles.dot, { width: w, backgroundColor: bg }]} />
                </ScalePress>
              );
            })}
          </View>

          {!reducedMotion && (
            <TouchableOpacity
              onPress={() => setPaused((p) => !p)}
              accessibilityRole="button"
              accessibilityLabel={paused ? "Resume slideshow" : "Pause slideshow"}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.pauseBtn}
            >
              <Icon name={paused ? "play" : "pause"} size={13} color={colors.inkMuted} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={onLogin}
            accessibilityRole="button"
            accessibilityLabel="Log in to KusinApp"
            style={[styles.btn, styles.loginBtn]}
          >
            <Text style={styles.loginText}>Log In</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={onSignup}
            accessibilityRole="button"
            accessibilityLabel="Create a KusinApp account"
            style={[styles.btn, styles.signupBtn]}
          >
            <Text style={styles.signupText}>Sign Up</Text>
            <Icon name="arrow-right" size={18} color={colors.primaryInk} style={{ marginLeft: 8 }} />
          </TouchableOpacity>
        </View>
        <Text style={styles.footer}>Cook with joy • Less prep, zero stress</Text>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.canvas, paddingTop: SAFE_TOP_PAD },
  slide: {
    flex: 1,
    alignItems: "center",
    paddingTop: 28,
    paddingHorizontal: 26,
  },
  titleWrap: { minHeight: 84, justifyContent: "center", alignItems: "center" },
  welcomeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.ink,
    textAlign: "center",
    lineHeight: 36,
  },
  wordmark: { width: 146, height: 40, marginLeft: 8 },
  imageArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  image: {},
  caption: {
    fontSize: 15,
    lineHeight: 23,
    color: colors.inkMuted,
    textAlign: "center",
    marginBottom: 18,
    paddingHorizontal: 8,
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    gap: 10,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  dot: { height: 7, borderRadius: 4, marginHorizontal: 4 },
  pauseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  actions: {
    flexDirection: "row",
    paddingHorizontal: 24,
    gap: 14,
    width: "100%",
    minHeight: 52,
    alignItems: "center",
  },
  btn: {
    flex: 1,
    minHeight: 52,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    paddingVertical: 13,
  },
  loginBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1.2,
    borderColor: colors.borderStrong,
  },
  signupBtn: { backgroundColor: colors.primary, ...shadow.button },
  loginText: { fontSize: 16, fontWeight: "700", color: colors.ink },
  signupText: { fontSize: 16, fontWeight: "700", color: colors.primaryInk },
  footer: {
    textAlign: "center",
    color: colors.inkMuted,
    fontSize: 12.5,
    marginTop: 14,
    marginBottom: 12,
  },
});
