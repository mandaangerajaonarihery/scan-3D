import React, { useRef } from 'react';
import {
  View,
  PanResponder,
  GestureResponderEvent,
  PanResponderGestureState,
  StyleSheet,
  TouchableOpacity,
  Text,
  SafeAreaView,
  Platform,
  StatusBar,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons'; 
import { PinchGestureHandler, PinchGestureHandlerGestureEvent } from 'react-native-gesture-handler';
import { Renderer } from 'expo-three';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { GLView } from 'expo-gl';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';  
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../types';

type ModelViewRouteProp = RouteProp<RootStackParamList, 'Image3d'>;

export default function ModelView() {
  const route = useRoute<ModelViewRouteProp>();
  const navigation = useNavigation();
  const { modelPath } = route.params;

  const modelRef = useRef<THREE.Object3D | null>(null);
  const lastRotation = useRef({ x: 0, y: 0 });
  const lastScale = useRef(1);
  const rendererRef = useRef<Renderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const glRef = useRef<any>(null);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_: GestureResponderEvent, gestureState: PanResponderGestureState) => {
        if (modelRef.current) {
          const deltaX = gestureState.dx * -0.002;
          const deltaY = gestureState.dy * 0.002;
          modelRef.current.rotation.y = lastRotation.current.y + deltaX;
          modelRef.current.rotation.x = Math.max(
            -Math.PI / 2,
            Math.min(Math.PI / 2, lastRotation.current.x - deltaY)
          );
        }
      },
      onPanResponderRelease: () => {
        if (modelRef.current) {
          lastRotation.current = {
            x: modelRef.current.rotation.x,
            y: modelRef.current.rotation.y,
          };
        }
      },
    })
  ).current;

  const onPinchGestureEvent = (event: PinchGestureHandlerGestureEvent) => {
    const scale = event.nativeEvent.scale;
    if (modelRef.current) {
      const newScale = THREE.MathUtils.clamp(scale * lastScale.current, 1, 4);
      modelRef.current.scale.setScalar(newScale);
    }
  };

  const onPinchGestureEnd = () => {
    lastScale.current = modelRef.current?.scale.x || 1;
  };

  const onContextCreate = async (gl: any) => {
    glRef.current = gl;
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.01, 1000);
    camera.position.z = 3;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    cameraRef.current = camera;

    const renderer = new Renderer({ gl });
    renderer.setSize(width, height);
    renderer.setClearColor(0xffffff);
    rendererRef.current = renderer;

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(0, 2, 5);
    scene.add(dirLight);

    if (!modelPath) {
      Alert.alert("Erreur", "Aucun chemin de modèle fourni.");
      return;
    }

    const loader = new GLTFLoader();
    loader.load(
      typeof modelPath === 'string' ? modelPath : modelPath.uri,
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scaleFactor = 2 / maxDim;

        model.scale.setScalar(scaleFactor);
        model.position.sub(center.multiplyScalar(scaleFactor));

        modelRef.current = model;
        scene.add(model);

        const animate = () => {
          requestAnimationFrame(animate);
          renderer.render(scene, camera);
          gl.endFrameEXP();
        };
        animate();
      },
      undefined,
      (error) => {
        console.error('Erreur chargement modèle:', error);
        Alert.alert('Erreur', 'Impossible de charger le modèle 3D.');
      }
    );
  };

  const handleGoBack = () => {
    navigation.goBack();
  };

  const handleDownload = async () => {
    try {
      const url = typeof modelPath === 'string' ? modelPath : modelPath.uri;
      const fileName = url.split('/').pop() || 'model.glb';
      const downloadPath = FileSystem.documentDirectory + fileName;

      // Télécharger le fichier dans le répertoire interne de l'app
      const { uri } = await FileSystem.downloadAsync(url, downloadPath);

      // Vérifier si le partage est disponible
      const isSharingAvailable = await Sharing.isAvailableAsync();
      if (!isSharingAvailable) {
        Alert.alert("Partage non disponible", "Le partage de fichiers n'est pas supporté sur cette plateforme.");
        return;
      }

      // Ouvrir le dialogue de partage/sauvegarde
      await Sharing.shareAsync(uri);

    } catch (error) {
      console.error('Erreur téléchargement:', error);
      Alert.alert("Erreur", "Échec du téléchargement ou du partage du fichier.");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleGoBack} style={styles.iconButton} activeOpacity={0.7}>
          <MaterialIcons name="arrow-back" size={28} color="#333" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Modèle 3D</Text>

        <TouchableOpacity onPress={handleDownload} style={styles.iconButton} activeOpacity={0.7}>
          <MaterialIcons name="file-download" size={28} color="#333" />
        </TouchableOpacity>
      </View>

      {/* Vue 3D avec gestions des gestes */}
      <PinchGestureHandler onGestureEvent={onPinchGestureEvent} onEnded={onPinchGestureEnd}>
        <View style={styles.glViewContainer} {...panResponder.panHandlers}>
          <GLView style={styles.glview} onContextCreate={onContextCreate} />
        </View>
      </PinchGestureHandler>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    backgroundColor: '#f8f8f8',
    borderBottomColor: '#ddd',
    borderBottomWidth: 1,
  },
  iconButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#222',
  },
  glViewContainer: {
    flex: 1,
  },
  glview: {
    flex: 1,
  },
});
