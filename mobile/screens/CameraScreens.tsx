import { AntDesign } from '@expo/vector-icons';
import { CameraType, CameraView, useCameraPermissions } from 'expo-camera';
import React, { useRef, useState } from 'react';
import {
  Animated,
  Button,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import * as Animatable from 'react-native-animatable';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { PinchGestureHandler, PinchGestureHandlerGestureEvent } from 'react-native-gesture-handler';

import { RootStackParamList } from '../types';

const MIN_PHOTOS = 4;
const MAX_PHOTOS = 50;
const API_URL = 'http://192.168.1.165:5000/upload';

type CameraScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Camera'>;

export default function CameraScreen() {
  const navigation = useNavigation<CameraScreenNavigationProp>();
  const [facing, setFacing] = useState<CameraType>('back');
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [capturedPhotos, setCapturedPhotos] = useState<any[]>([]);
  const [feedbackOpacity] = useState(new Animated.Value(0));
  const [zoom, setZoom] = useState(0);
  const baseZoom = useRef(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedModelData, setUploadedModelData] = useState<any>(null);
  const [projectName, setProjectName] = useState('');
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const showFeedback = () => {
    Animated.sequence([
      Animated.timing(feedbackOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.delay(800),
      Animated.timing(feedbackOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();
  };

  if (!permission?.granted) {
    return (
      <View style={styles.centered}>
        <Text style={styles.permissionText}>
          Nous avons besoin de votre autorisation pour utiliser la caméra.
        </Text>
        <Button onPress={requestPermission} title="Autoriser la caméra" />
      </View>
    );
  }

  const handlePickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
      allowsMultipleSelection: true,
    });

    if (!result.canceled) {
      const selected = result.assets.map((asset) => ({
        uri: asset.uri,
        name: asset.fileName || asset.uri.split('/').pop(),
        type: asset.type === 'image' ? 'image/jpeg' : 'application/octet-stream',
      }));

      setCapturedPhotos((prev) => [...prev, ...selected]);
    }
  };

  const takePhoto = async () => {
    if (cameraRef.current && capturedPhotos.length < MAX_PHOTOS) {
      const photo = await cameraRef.current.takePictureAsync({ quality: 1 });
      setCapturedPhotos((prev) => [
        ...prev,
        {
          uri: photo.uri,
          name: photo.uri.split('/').pop(),
          type: 'image/jpeg',
        },
      ]);
      showFeedback();
    }
  };

  const deletePhoto = (index: number) => {
    setCapturedPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleCamera = () => {
    setFacing((prev) => (prev === 'back' ? 'front' : 'back'));
  };

  const canSend = capturedPhotos.length >= MIN_PHOTOS;

  const handleSendPhotos = () => {
    if (!canSend || isUploading) return;
    setIsModalVisible(true);
  };

  const uploadPhotos = async () => {
    if (!canSend || isUploading) return;

    if (!projectName.trim()) {
      Alert.alert('Erreur', 'Veuillez entrer un nom de projet.');
      return;
    }

    setIsUploading(true);
    setIsModalVisible(false);

    const formData = new FormData();
    formData.append('model_name', projectName.trim());

    capturedPhotos.forEach((photo) => {
      formData.append('photos', {
        uri: photo.uri,
        name: photo.name,
        type: photo.type,
      } as any);
    });

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.ok) {
        const result = await response.json();

        const fullModelUrl = `http://192.168.1.165:5000${result.model_url}`;
        const fullPreviewImageUrl = `http://192.168.1.165:5000${result.preview_image_url}`;

        setUploadedModelData({ ...result, model_url: fullModelUrl });
        setPreviewImageUrl(fullPreviewImageUrl);

        Alert.alert('Succès', 'Photos envoyées ! ID: ' + result.project_id);

        navigation.navigate('Home', { newModelData: { ...result, model_url: fullModelUrl } });

        setCapturedPhotos([]);
        setProjectName('');
      } else {
        const errorText = await response.text();
        Alert.alert('Erreur', `Échec: ${response.status} - ${errorText}`);
      }
    } catch (error) {
      console.error("Erreur lors de l'envoi:", error);
      Alert.alert('Erreur', 'Connexion au serveur impossible.');
    } finally {
      setIsUploading(false);
    }
  };

  // Gestion du zoom par pincement
  const onPinchGestureEvent = (event: PinchGestureHandlerGestureEvent) => {
    let newZoom = baseZoom.current + (event.nativeEvent.scale - 1) / 10;
    newZoom = Math.min(Math.max(newZoom, 0), 1);
    setZoom(newZoom);
  };

  return (
    <View style={styles.container}>
      <ExpoStatusBar style="dark" hidden={false} translucent={false} />

      <PinchGestureHandler
        onGestureEvent={onPinchGestureEvent}
        onHandlerStateChange={(event) => {
          if (event.nativeEvent.state === 5) {
            baseZoom.current = zoom;
          }
        }}
      >
        <View style={{ flex: 1 }}>
          <CameraView ref={cameraRef} style={styles.camera} facing={facing} zoom={zoom} />
        </View>
      </PinchGestureHandler>

      <View style={styles.topControls}>
        <TouchableOpacity onPress={toggleCamera} style={styles.switchButton}>
          <Ionicons name="sync-outline" size={26} color="#0a687a" />
        </TouchableOpacity>
        <Text style={styles.countText}>{capturedPhotos.length} / {MAX_PHOTOS}</Text>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity style={styles.captureButton} onPress={handlePickImage}>
          <AntDesign name="picture" size={32} color="white" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={takePhoto}
          style={[styles.captureButton, capturedPhotos.length >= MAX_PHOTOS && styles.disabled]}
          disabled={capturedPhotos.length >= MAX_PHOTOS}
        >
          <AntDesign name="camera" size={36} color="#fff" />
        </TouchableOpacity>
      </View>

      {capturedPhotos.length > 0 && (
        <ScrollView horizontal style={styles.gallery} contentContainerStyle={{ paddingHorizontal: 10 }}>
          {capturedPhotos.map((photo, index) => (
            <Animatable.View key={index} animation="zoomIn" duration={500} style={styles.thumbnailContainer}>
              <Image source={{ uri: photo.uri }} style={styles.thumbnail} resizeMode="cover" />
              <TouchableOpacity onPress={() => deletePhoto(index)} style={styles.deleteIcon}>
                <AntDesign name="closecircle" size={16} color="#b22222" />
              </TouchableOpacity>
            </Animatable.View>
          ))}
        </ScrollView>
      )}

      {/* Affichage de la preview de la première photo uploadée */}
      {previewImageUrl && (
        <View style={styles.previewContainer}>
          <Text style={{ color: 'white', marginBottom: 8, fontWeight: 'bold', textAlign: 'center' }}>
            Première photo uploadée (preview)
          </Text>
          <Image source={{ uri: previewImageUrl }} style={styles.preview} resizeMode="contain" />
        </View>
      )}

      <TouchableOpacity
        onPress={handleSendPhotos}
        style={[styles.sendButton, !canSend && styles.disabledSendButton]}
        disabled={!canSend || isUploading}
      >
        <Text style={styles.sendText}>
          {isUploading ? 'Envoi en cours...' : `Envoyer les photos (${capturedPhotos.length}/${MAX_PHOTOS})`}
        </Text>
      </TouchableOpacity>

      <Animated.View style={[styles.feedback, { opacity: feedbackOpacity }]}>
        <Text style={styles.feedbackText}>Photo capturée !</Text>
      </Animated.View>

      <Modal
        animationType="slide"
        transparent={true}
        visible={isModalVisible}
        onRequestClose={() => setIsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Nom du projet</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Entrez le nom de votre projet"
              value={projectName}
              onChangeText={setProjectName}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={uploadPhotos}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: '#e76f51' }]}
                onPress={() => {
                  setProjectName('');
                  setIsModalVisible(false);
                }}
              >
                <Text style={styles.modalButtonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalButton}
                onPress={uploadPhotos}
              >
                <Text style={styles.modalButtonText}>Envoyer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDEEE1',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
    width: '80%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 10,
    borderRadius: 8,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalButton: {
    backgroundColor: '#2A9D8F',
    padding: 10,
    borderRadius: 8,
    flex: 1,
    marginHorizontal: 5,
  },
  modalButtonText: {
    color: '#fff',
    textAlign: 'center',
    fontWeight: 'bold',
  },
  camera: {
    flex: 1,
    overflow: 'hidden',
  },
  topControls: {
    marginTop: 10,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  countText: {
    fontSize: 14,
    color: '#888',
  },
  disabled: {
    opacity: 0.5,
  },
  disabledSendButton: {
    backgroundColor: '#ccc',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginVertical: 15,
  },
  captureButton: {
    backgroundColor: '#0a687a',
    padding: 16,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButton: {
    backgroundColor: '#2A9D8F',
    paddingVertical: 14,
    borderRadius: 50,
    alignItems: 'center',
    margin: 20,
    bottom: 25,
  },
  sendText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  feedback: {
    position: 'absolute',
    bottom: 110,
    alignSelf: 'center',
    backgroundColor: '#2A9D8F',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
  },
  feedbackText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  permissionText: {
    fontSize: 16,
    marginBottom: 10,
  },
  gallery: {
    maxHeight: 100,
  },
  thumbnailContainer: {
    marginRight: 10,
    position: 'relative',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  thumbnail: {
    width: 80,
    height: 80,
    borderRadius: 8,
  },
  deleteIcon: {
    position: 'absolute',
    top: -1,
    right: -0.5,
    backgroundColor: '#fff',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewContainer: {
    position: 'absolute',
    top: 80,
    left: 0,
    right: 0,
    bottom: 140,
    backgroundColor: '#000000bb',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  preview: {
    width: '100%',
    height: '80%',
    borderRadius: 20,
  },
});
