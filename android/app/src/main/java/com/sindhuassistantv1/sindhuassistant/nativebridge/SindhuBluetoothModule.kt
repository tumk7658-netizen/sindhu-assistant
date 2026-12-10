package com.sindhuassistantv1.sindhuassistant.nativebridge

import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanResult
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.modules.core.DeviceEventManagerModule

@ReactModule(name = SindhuBluetoothModule.NAME)
class SindhuBluetoothModule(
    private val appContext: ReactApplicationContext
) : ReactContextBaseJavaModule(appContext) {

    companion object {
        const val NAME = "SindhuBluetoothModule"
    }

    private val manager = appContext.getSystemService(Context.BLUETOOTH_SERVICE) as BluetoothManager
    private val adapter: BluetoothAdapter? get() = manager.adapter
    private var classicReceiverRegistered = false
    private var gatt: BluetoothGatt? = null

    override fun getName(): String = NAME

    private fun hasPermission(permission: String): Boolean =
        ContextCompat.checkSelfPermission(appContext, permission) == PackageManager.PERMISSION_GRANTED

    private fun requireConnectPermission(promise: Promise): Boolean {
        if (Build.VERSION.SDK_INT >= 31 &&
            !hasPermission(android.Manifest.permission.BLUETOOTH_CONNECT)
        ) {
            promise.reject("BLUETOOTH_PERMISSION_REQUIRED", "Nearby devices permission is required.")
            return false
        }
        return true
    }

    private fun emit(name: String, payload: WritableMap) {
        if (appContext.hasActiveReactInstance()) {
            appContext.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(name, payload)
        }
    }

    private fun deviceMap(device: BluetoothDevice, rssi: Int? = null): WritableMap =
        Arguments.createMap().apply {
            putString("address", device.address)
            putString("name", try { device.name } catch (_: SecurityException) { null })
            putInt("bondState", device.bondState)
            putInt("type", device.type)
            if (rssi != null) putInt("rssi", rssi)
        }

    private val classicReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            when (intent?.action) {
                BluetoothDevice.ACTION_FOUND -> {
                    val device = if (Build.VERSION.SDK_INT >= 33) {
                        intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice::class.java)
                    } else {
                        @Suppress("DEPRECATION")
                        intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
                    } ?: return
                    val rssi = intent.getShortExtra(BluetoothDevice.EXTRA_RSSI, Short.MIN_VALUE).toInt()
                    emit("onClassicDeviceFound", deviceMap(device, rssi))
                }
                BluetoothAdapter.ACTION_DISCOVERY_FINISHED -> {
                    emit("onClassicScanFinished", Arguments.createMap())
                }
                BluetoothDevice.ACTION_BOND_STATE_CHANGED -> {
                    val device = if (Build.VERSION.SDK_INT >= 33) {
                        intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice::class.java)
                    } else {
                        @Suppress("DEPRECATION")
                        intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
                    } ?: return
                    emit("onBondStateChanged", deviceMap(device))
                }
            }
        }
    }

    private val bleCallback = object : ScanCallback() {
        override fun onScanResult(callbackType: Int, result: ScanResult) {
            emit("onBleDeviceFound", deviceMap(result.device, result.rssi))
        }
        override fun onScanFailed(errorCode: Int) {
            emit("onBleScanError", Arguments.createMap().apply { putInt("code", errorCode) })
        }
    }

    @ReactMethod
    fun getAdapterState(promise: Promise) {
        try {
            val current = adapter
            promise.resolve(when {
                current == null -> "unavailable"
                current.isEnabled -> "on"
                else -> "off"
            })
        } catch (error: Exception) {
            promise.reject("BLUETOOTH_STATE_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun getBondedDevices(promise: Promise) {
        if (!requireConnectPermission(promise)) return
        try {
            val current = adapter
            if (current == null) {
                promise.reject("BLUETOOTH_UNAVAILABLE", "This Android device has no Bluetooth adapter.")
                return
            }
            val result = Arguments.createArray()
            current.bondedDevices.forEach { result.pushMap(deviceMap(it)) }
            promise.resolve(result)
        } catch (error: Exception) {
            promise.reject("BLUETOOTH_BONDED_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun startClassicDiscovery(promise: Promise) {
        if (!requireConnectPermission(promise)) return
        if (Build.VERSION.SDK_INT >= 31 && !hasPermission(android.Manifest.permission.BLUETOOTH_SCAN)) {
            promise.reject("BLUETOOTH_SCAN_PERMISSION_REQUIRED", "Nearby devices scan permission is required.")
            return
        }
        try {
            val current = adapter ?: run {
                promise.reject("BLUETOOTH_UNAVAILABLE", "Bluetooth adapter unavailable")
                return
            }
            if (current.isDiscovering) current.cancelDiscovery()
            if (!classicReceiverRegistered) {
                val filter = IntentFilter().apply {
                    addAction(BluetoothDevice.ACTION_FOUND)
                    addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED)
                    addAction(BluetoothDevice.ACTION_BOND_STATE_CHANGED)
                }
                ContextCompat.registerReceiver(
                    appContext, classicReceiver, filter, ContextCompat.RECEIVER_EXPORTED
                )
                classicReceiverRegistered = true
            }
            promise.resolve(current.startDiscovery())
        } catch (error: Exception) {
            promise.reject("BLUETOOTH_DISCOVERY_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun stopClassicDiscovery(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT < 31 || hasPermission(android.Manifest.permission.BLUETOOTH_CONNECT)) {
                adapter?.cancelDiscovery()
            }
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("BLUETOOTH_STOP_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun pairDevice(address: String, promise: Promise) {
        if (!requireConnectPermission(promise)) return
        try {
            val current = adapter ?: run {
                promise.reject("BLUETOOTH_UNAVAILABLE", "Bluetooth adapter unavailable")
                return
            }
            val device = current.getRemoteDevice(address)
            // Android owns the pairing dialog and authentication; the app never
            // bypasses the system consent flow or uses privileged pairing APIs.
            promise.resolve(device.bondState == BluetoothDevice.BOND_BONDED || device.createBond())
        } catch (error: Exception) {
            promise.reject("BLUETOOTH_PAIR_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun startBleScan(promise: Promise) {
        if (!requireConnectPermission(promise)) return
        if (Build.VERSION.SDK_INT >= 31 && !hasPermission(android.Manifest.permission.BLUETOOTH_SCAN)) {
            promise.reject("BLUETOOTH_SCAN_PERMISSION_REQUIRED", "Nearby devices scan permission is required.")
            return
        }
        try {
            val scanner = adapter?.bluetoothLeScanner ?: run {
                promise.reject("BLE_UNAVAILABLE", "Bluetooth LE scanner unavailable")
                return
            }
            scanner.startScan(bleCallback)
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("BLE_SCAN_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun stopBleScan(promise: Promise) {
        try {
            adapter?.bluetoothLeScanner?.stopScan(bleCallback)
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("BLE_STOP_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun connectBle(address: String, promise: Promise) {
        if (!requireConnectPermission(promise)) return
        try {
            val device = adapter?.getRemoteDevice(address) ?: run {
                promise.reject("BLUETOOTH_UNAVAILABLE", "Bluetooth adapter unavailable")
                return
            }
            gatt?.close()
            gatt = device.connectGatt(appContext, false, object : BluetoothGattCallback() {
                override fun onConnectionStateChange(g: BluetoothGatt, status: Int, newState: Int) {
                    emit("onBleConnectionState", Arguments.createMap().apply {
                        putString("address", address)
                        putInt("status", status)
                        putString("state", if (newState == BluetoothProfile.STATE_CONNECTED) "connected" else "disconnected")
                    })
                    if (newState == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                        g.discoverServices()
                    }
                }

                override fun onServicesDiscovered(g: BluetoothGatt, status: Int) {
                    val services = Arguments.createArray()
                    if (status == BluetoothGatt.GATT_SUCCESS) {
                        g.services.forEach { service ->
                            val characteristics = Arguments.createArray()
                            service.characteristics.forEach { characteristic ->
                                characteristics.pushMap(Arguments.createMap().apply {
                                    putString("uuid", characteristic.uuid.toString())
                                    putInt("properties", characteristic.properties)
                                })
                            }
                            services.pushMap(Arguments.createMap().apply {
                                putString("uuid", service.uuid.toString())
                                putArray("characteristics", characteristics)
                            })
                        }
                    }
                    emit("onBleServicesDiscovered", Arguments.createMap().apply {
                        putString("address", address)
                        putInt("status", status)
                        putArray("services", services)
                    })
                }
            }, BluetoothDevice.TRANSPORT_LE)
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("BLE_CONNECT_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun disconnectBle(promise: Promise) {
        try {
            gatt?.disconnect()
            gatt?.close()
            gatt = null
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("BLE_DISCONNECT_ERROR", error.message, error)
        }
    }

    @ReactMethod
    fun addListener(eventName: String) { }

    @ReactMethod
    fun removeListeners(count: Int) { }

    override fun invalidate() {
        try {
            adapter?.cancelDiscovery()
            adapter?.bluetoothLeScanner?.stopScan(bleCallback)
            if (classicReceiverRegistered) appContext.unregisterReceiver(classicReceiver)
            gatt?.close()
        } catch (_: Exception) { }
        classicReceiverRegistered = false
        gatt = null
        super.invalidate()
    }
}
