import { Request, Response } from 'express';
import { db } from '../config/database';
import { StatusCodes } from 'http-status-codes';

// Fetch current nutrition profile
export async function getProfile(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  try {
    const profile = await db.nutritionProfile.findUnique({
      where: { userId }
    });
    
    if (!profile) {
      res.json({ needsSetup: true });
      return;
    }
    
    res.json(profile);
  } catch (error: any) {
    console.error('Error fetching nutrition profile:', error);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ error: 'Failed to fetch nutrition profile' });
  }
}

// Save nutrition profile mapped from the 8-step wizard payload
export async function updateProfile(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const {
    planType,
    goal,
    dietPreference,
    sex,
    age,
    heightCm,
    weightKg,
    activityLevel,
    trainingDaysPerWeek,
    bmrKcal,
    tdeeKcal,
    targetKcalTraining,
    targetKcalRest,
    proteinG,
    carbsG,
    fatG,
    waterMl
  } = req.body;

  try {
    const profile = await db.nutritionProfile.upsert({
      where: { userId },
      create: {
        userId,
        planType,
        goal,
        dietPreference,
        sex,
        age: age ? parseInt(age.toString()) : null,
        heightCm,
        weightKg,
        activityLevel,
        trainingDaysPerWeek: trainingDaysPerWeek ? parseInt(trainingDaysPerWeek.toString()) : null,
        bmrKcal,
        tdeeKcal,
        targetKcalTraining: targetKcalTraining ? parseInt(targetKcalTraining.toString()) : null,
        targetKcalRest: targetKcalRest ? parseInt(targetKcalRest.toString()) : null,
        proteinG: proteinG ? parseInt(proteinG.toString()) : null,
        carbsG: carbsG ? parseInt(carbsG.toString()) : null,
        fatG: fatG ? parseInt(fatG.toString()) : null,
        waterMl: waterMl ? parseInt(waterMl.toString()) : null
      },
      update: {
        ...(planType !== undefined && { planType }),
        ...(goal !== undefined && { goal }),
        ...(dietPreference !== undefined && { dietPreference }),
        ...(sex !== undefined && { sex }),
        ...(age !== undefined && { age: age ? parseInt(age.toString()) : null }),
        ...(heightCm !== undefined && { heightCm }),
        ...(weightKg !== undefined && { weightKg }),
        ...(activityLevel !== undefined && { activityLevel }),
        ...(trainingDaysPerWeek !== undefined && { trainingDaysPerWeek: trainingDaysPerWeek ? parseInt(trainingDaysPerWeek.toString()) : null }),
        ...(bmrKcal !== undefined && { bmrKcal }),
        ...(tdeeKcal !== undefined && { tdeeKcal }),
        ...(targetKcalTraining !== undefined && { targetKcalTraining: targetKcalTraining ? parseInt(targetKcalTraining.toString()) : null }),
        ...(targetKcalRest !== undefined && { targetKcalRest: targetKcalRest ? parseInt(targetKcalRest.toString()) : null }),
        ...(proteinG !== undefined && { proteinG: proteinG ? parseInt(proteinG.toString()) : null }),
        ...(carbsG !== undefined && { carbsG: carbsG ? parseInt(carbsG.toString()) : null }),
        ...(fatG !== undefined && { fatG: fatG ? parseInt(fatG.toString()) : null }),
        ...(waterMl !== undefined && { waterMl: waterMl ? parseInt(waterMl.toString()) : null }),
      }
    });

    // Generate Standard Meal Plan
    await db.mealPlan.deleteMany({ where: { userId } });
    
    const mealPlan = await db.mealPlan.create({
      data: {
        userId,
        profileId: profile.id,
        name: 'Daily Plan',
        dayType: 'training',
        totalKcal: profile.targetKcalTraining || 0,
        proteinG: profile.proteinG || 0,
        carbsG: profile.carbsG || 0,
        fatG: profile.fatG || 0,
        isAiGenerated: false,
        slots: {
          create: [
            { slotName: 'Breakfast', slotTime: '08:00', sortOrder: 1, targetKcal: Math.round((profile.targetKcalTraining || 0) * 0.25) },
            { slotName: 'Lunch', slotTime: '13:00', sortOrder: 2, targetKcal: Math.round((profile.targetKcalTraining || 0) * 0.35) },
            { slotName: 'Snack', slotTime: '16:00', sortOrder: 3, targetKcal: Math.round((profile.targetKcalTraining || 0) * 0.15) },
            { slotName: 'Dinner', slotTime: '19:00', sortOrder: 4, targetKcal: Math.round((profile.targetKcalTraining || 0) * 0.25) }
          ]
        }
      }
    });

    res.json({ profile, mealPlan });
  } catch (error: any) {
    console.error('Error updating nutrition profile:', error);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ error: 'Failed to save nutrition profile' });
  }
}

// Fetch the daily generated meal plan
export async function getMealPlan(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  
  try {
    // Look up today's or the active meal plan
    // Since we don't have generation logic here yet, we'll try fetching whatever plan exists
    // Fallback to needsSetup = true if no active plan
    
    const profile = await db.nutritionProfile.findUnique({ where: { userId } });
    if (!profile || !profile.targetKcalTraining) {
      res.json({ needsSetup: true });
      return;
    }
    
    const activePlan = await db.mealPlan.findFirst({
      where: { userId },
      include: {
        slots: {
          orderBy: { sortOrder: 'asc' }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    
    if (activePlan) {
      res.json(activePlan);
    } else {
      res.json({ needsSetup: false, message: 'Profile exists but no plan found' });
    }
    
  } catch (error: any) {
    console.error('Error fetching meal plan:', error);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ error: error.message });
  }
}

// Get the Meal Dashboard (Profile targets + Today's logs + Plan slots)
export async function getDashboard(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  
  try {
    const profile = await db.nutritionProfile.findUnique({ where: { userId } });
    if (!profile || !profile.targetKcalTraining) {
      res.json({ needsSetup: true });
      return;
    }

    const plan = await db.mealPlan.findFirst({
      where: { userId },
      include: { slots: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { createdAt: 'desc' }
    });

    const todayDate = new Date().toISOString().slice(0, 10);
    const foodLogs = await db.foodLog.findMany({
      where: { userId, logDate: new Date(todayDate) }
    });

    const waterLog = await db.waterLog.findUnique({
      where: { userId_logDate: { userId, logDate: new Date(todayDate) } }
    });

    // Calculate sum of consumed macros
    const consumed = foodLogs.reduce((acc, log) => {
      return {
        kcal: acc.kcal + Number(log.kcal || 0),
        protein: acc.protein + Number(log.proteinG || 0),
        carbs: acc.carbs + Number(log.carbsG || 0),
        fat: acc.fat + Number(log.fatG || 0)
      };
    }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });

    res.json({
      needsSetup: false,
      profile,
      plan,
      foodLogs,
      consumed,
      waterMl: waterLog?.amountMl || 0
    });

  } catch (error: any) {
    console.error('Error fetching meal dashboard:', error);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ error: error.message });
  }
}

// Log a food entry
export async function logFood(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { mealSlot, foodName, amountG, kcal, proteinG, carbsG, fatG } = req.body;
  const todayDate = new Date().toISOString().slice(0, 10);

  try {
    const log = await db.foodLog.create({
      data: {
        userId,
        logDate: new Date(todayDate),
        mealSlot,
        foodName,
        amountG,
        kcal,
        proteinG,
        carbsG,
        fatG
      }
    });
    res.json(log);
  } catch (error: any) {
    console.error('Error logging food:', error);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ error: error.message });
  }
}

// Update settings like meal frequency, diet mode, activity level
export async function updateSettings(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const { activityLevel, dietType, mealFrequency } = req.body;

  try {
    const profile = await db.nutritionProfile.upsert({
      where: { userId },
      create: {
        userId,
        activityLevel,
        dietPreference: dietType
      },
      update: {
        ...(activityLevel !== undefined && { activityLevel }),
        ...(dietType !== undefined && { dietPreference: dietType })
      }
    });

    if (mealFrequency) {
      await db.mealPlan.deleteMany({ where: { userId } });
      const mealPlan = await db.mealPlan.create({
        data: {
          userId,
          profileId: profile.id,
          name: 'Daily Plan',
          dayType: 'training',
          totalKcal: profile.targetKcalTraining || 0,
          proteinG: profile.proteinG || 0,
          carbsG: profile.carbsG || 0,
          fatG: profile.fatG || 0,
          isAiGenerated: false,
          slots: {
            create: Array.from({ length: Number(mealFrequency) }).map((_, i) => ({
              slotName: `Meal ${i + 1}`,
              slotTime: '08:00',
              sortOrder: i + 1,
              targetKcal: Math.round((profile.targetKcalTraining || 0) / Number(mealFrequency))
            }))
          }
        }
      });
      res.json({ profile, mealPlan });
      return;
    }

    res.json({ profile });
  } catch (error: any) {
    console.error('Error updating meal settings:', error);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ error: 'Failed to update meal settings' });
  }
}
