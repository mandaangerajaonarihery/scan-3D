import React from 'react';
import { StatusBar } from 'expo-status-bar';
import {
    View,
    Text,
    Image,
    FlatList,
    StyleSheet,
    TouchableOpacity,
    SafeAreaView,
    Platform,
} from 'react-native';
import * as Animatable from 'react-native-animatable';
import { useNavigation } from '@react-navigation/native';
import { RootStackParamList } from '../types';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useRoute, RouteProp } from '@react-navigation/native';

import VoirSimple from './VoirSimple';

// HomeScreen.tsx

interface Model3D {
    id: string;
    name: string;
    date: string;
    modelPath: { uri: string } | any; // L'idéal est { uri: string }
}

const DUMMY_MODELS: Model3D[] = [
    { id: '1', name: 'ballon', date: '2025-06-27', modelPath: require('../assets/images/boly.glb') },
    { id: '2', name: 'souris', date: '2025-06-10', modelPath: require('../assets/images/model.glb') }, // Exemple
    { id: '3', name: 'ballon', date: '2025-06-10', modelPath: require('../assets/images/boly.glb') },
    { id: '4', name: 'ballon', date: '2025-06-10', modelPath: require('../assets/images/boly.glb') },
];

type HomeScreenRouteProp = RouteProp<RootStackParamList, 'Home'>;

export default function HomeScreen() {
    type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;
    const navigation = useNavigation<HomeScreenNavigationProp>();
    const route = useRoute<HomeScreenRouteProp>();
    const newModel = route.params?.newModelData;

    const handleAddModel = () => {
        navigation.navigate("Camera");
    };

    const handleModelCardPress = (model: Model3D) => {
        navigation.navigate("Image3d", { modelPath: model.modelPath });
    };

    
    // Correction ici : suppression de l'accolade fermante en trop et récupération du nom depuis JSON
    const newModelFormatted: Model3D | null = newModel
        ? {
            id: newModel.project_id.toString(),
              name: newModel.model_name || 'Nouveau modèle',
            date: new Date().toISOString().slice(0, 10),
            modelPath: { uri: newModel.model_url },
        }
        : null;

    const MODELS: Model3D[] = newModelFormatted
        ? [newModelFormatted, ...DUMMY_MODELS]
        : DUMMY_MODELS;

    const groupedByDate = MODELS.reduce((acc, model) => {
        if (!acc[model.date]) acc[model.date] = [];
        acc[model.date].push(model);
        return acc;
    }, {} as Record<string, Model3D[]>);

    return (
        <SafeAreaView style={styles.container}>
            <Animatable.View animation="slideInDown" duration={500} style={styles.header}>
                <View style={styles.logo}>
                    <VoirSimple modelPath={'../assets/images/logo.glb'} />
                </View>
                <Text style={styles.headerTitle}>Mes Scans 3D</Text>
                <TouchableOpacity onPress={handleAddModel} style={styles.plusIconContainer}>
                    <Image
                        source={require('../assets/images/plus.png')}
                        style={styles.plusIcon}
                    />
                </TouchableOpacity>
            </Animatable.View>
            <Animatable.View animation="fadeIn" delay={300}>
                <FlatList
                    data={Object.entries(groupedByDate)}
                    keyExtractor={([date]) => date}
                    renderItem={({ item }) => {
                        const [date, models] = item;
                        return (
                            <View style={styles.dateGroup}>
                                <Text style={styles.dateLabel}>{date}</Text>
                                <FlatList
                                    data={models}
                                    keyExtractor={(m) => m.id}
                                    numColumns={2}
                                    columnWrapperStyle={styles.row}
                                    renderItem={({ item }) => (
                                        <TouchableOpacity
                                            style={styles.modelCard}
                                            onPress={() => handleModelCardPress(item)}
                                        >
                                            <View style={styles.preview3D}>
                                                <VoirSimple modelPath={item.modelPath} />
                                                <Text style={styles.modelName}>{item.name}</Text>
                                            </View>
                                        </TouchableOpacity>
                                    )}
                                />
                            </View>
                        );
                    }}
                    ListEmptyComponent={<Text style={styles.emptyList}>Aucun modèle trouvé</Text>}
                />
            </Animatable.View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FDEEE1',
        paddingTop: Platform.OS === 'android' ? 40 : 0,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#0a687a',
        paddingVertical: 6,
        paddingHorizontal: 15,
        justifyContent: 'space-between',
        elevation: 3,
    },
    logo: {
        width: 40,
        height: 40,
        resizeMode: 'contain',
    },
    headerTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#fff',
    },
    plusIconContainer: {
        padding: 6,
    },
    plusIcon: {
        width: 28,
        height: 28,
        resizeMode: 'contain',
        color: '#fff',
    },
    dateGroup: {
        marginBottom: 25,
        marginLeft: 15,
        marginRight: 15,
    },
    dateLabel: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 8,
        borderBottomWidth: 1,
        borderColor: '#ccc',
        paddingBottom: 4,
        color: '#0B3948',
    },
    row: {
        justifyContent: 'space-between',
    },
    modelCard: {
        flex: 1,
        borderRadius: 12,
        overflow: 'hidden',
        height: 160,
    },
    preview3D: {
        flex: 1,
        justifyContent: 'flex-end',
        padding: 10,
    },
    modelName: {
        fontWeight: 'bold',
        color: '#0a687a',
        fontSize: 14,
    },
    emptyList: {
        textAlign: 'center',
        marginTop: 50,
        color: '#888',
    },
});
