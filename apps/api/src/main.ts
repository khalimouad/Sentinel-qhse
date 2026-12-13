import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { CONFIG, type Config } from './auth.js';
import { json } from 'express';

export async function createApplication() {
  const app = await NestFactory.create(AppModule,{bodyParser:false,abortOnError:false,logger:process.env.VERCEL ? ['error','warn'] : undefined});
  app.use(json({limit:'5mb'}));
  const config = app.get<Config>(CONFIG);
  app.use(helmet());
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  const document = SwaggerModule.createDocument(app,new DocumentBuilder().setTitle('Sentinelle API')
    .setDescription('Tenant- and site-scoped QHSE foundation. X-Tenant-Id selects an authorized membership.')
    .setVersion('0.2.0').addBearerAuth().build());
  SwaggerModule.setup('api/docs',app,document);
  return { app, config };
}
